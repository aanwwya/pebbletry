import { Card } from "@/types";

export const LISTEN_SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export type ListenSpeed = (typeof LISTEN_SPEEDS)[number];
export const DEFAULT_LISTEN_SPEED: ListenSpeed = 1;
export const LISTEN_SEGMENT_LIMIT = 3000;

export type ListenStatus = "idle" | "playing" | "paused" | "ended" | "error";
export type ListenError = "empty" | "unavailable" | "failed";
export type ListenSegmentKind = "question" | "answer";

export interface ListenSegment {
  kind: ListenSegmentKind;
  text: string;
}

export type ListenCard = Pick<Card, "question" | "answer">;

export interface ListenDeck {
  id: string;
  title: string;
  cards: ListenCard[];
}

export interface ListenState {
  status: ListenStatus;
  deck: ListenDeck | null;
  cardIndex: number;
  segmentIndex: number;
  autoAdvance: boolean;
  speed: ListenSpeed;
  error: ListenError | null;
}

export function initialListenState(speed: ListenSpeed = DEFAULT_LISTEN_SPEED): ListenState {
  return {
    status: "idle",
    deck: null,
    cardIndex: 0,
    segmentIndex: 0,
    autoAdvance: true,
    speed,
    error: null
  };
}

export function isListenSpeed(value: unknown): value is ListenSpeed {
  return (
    typeof value === "number" &&
    (LISTEN_SPEEDS as readonly number[]).includes(value)
  );
}

function normalizeSpeechText(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function ensureTerminalPunctuation(text: string): string {
  return /[.!?…]["')\]]?$/.test(text) ? text : `${text}.`;
}

function splitByWords(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let start = 0; start < word.length; start += maxChars) {
        chunks.push(word.slice(start, start + maxChars));
      }
      continue;
    }
    if (!current) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      chunks.push(current);
      current = word;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function splitSentences(text: string): string[] {
  const matched = text.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g);
  if (!matched) {
    return [text];
  }
  return matched.map((sentence) => sentence.trim()).filter(Boolean);
}

function splitIntoChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) {
    return [text];
  }

  const chunks: string[] = [];
  let current = "";

  for (const sentence of splitSentences(text)) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      chunks.push(...splitByWords(sentence, maxChars));
      continue;
    }
    if (!current) {
      current = sentence;
      continue;
    }
    if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function buildKindSegments(
  kind: ListenSegmentKind,
  label: string,
  rawText: string | null | undefined,
  maxChars: number
): ListenSegment[] {
  const normalized = normalizeSpeechText(rawText);
  if (!normalized) {
    return [];
  }
  const lead = `${label}. `;
  const body = ensureTerminalPunctuation(normalized);
  const bodyLimit = Math.max(40, maxChars - lead.length);
  return splitIntoChunks(body, bodyLimit).map((chunk, index) => ({
    kind,
    text: index === 0 ? `${lead}${chunk}` : chunk
  }));
}

export function buildListenSegments(
  card: ListenCard,
  maxChars: number = LISTEN_SEGMENT_LIMIT
): ListenSegment[] {
  const limit = Math.max(80, Math.floor(maxChars));
  return [
    ...buildKindSegments("question", "Question", card.question, limit),
    ...buildKindSegments("answer", "Answer", card.answer, limit)
  ];
}

function hasPlayableCard(card: ListenCard | undefined): boolean {
  return Boolean(card) && buildListenSegments(card as ListenCard).length > 0;
}

function nextPlayableCardIndex(cards: ListenCard[], fromIndex: number): number | null {
  for (let index = Math.max(0, fromIndex); index < cards.length; index += 1) {
    if (hasPlayableCard(cards[index])) {
      return index;
    }
  }
  return null;
}

function previousPlayableCardIndex(cards: ListenCard[], fromIndex: number): number | null {
  for (let index = Math.min(cards.length - 1, fromIndex); index >= 0; index -= 1) {
    if (hasPlayableCard(cards[index])) {
      return index;
    }
  }
  return null;
}

function snapshotDeck(deck: ListenDeck): ListenDeck {
  return {
    id: deck.id,
    title: deck.title,
    cards: deck.cards.map((card) => ({
      question: card.question,
      answer: card.answer
    }))
  };
}

export function startListen(
  state: ListenState,
  deck: ListenDeck,
  options: { cardIndex?: number; autoAdvance?: boolean } = {}
): ListenState {
  const snapshot = snapshotDeck(deck);
  const autoAdvance = options.autoAdvance ?? true;
  const requested = Number.isFinite(options.cardIndex) ? Math.floor(options.cardIndex ?? 0) : 0;

  if (snapshot.cards.length === 0) {
    return {
      status: "error",
      deck: snapshot,
      cardIndex: 0,
      segmentIndex: 0,
      autoAdvance,
      speed: state.speed,
      error: "empty"
    };
  }

  const safeRequested = Math.min(Math.max(requested, 0), snapshot.cards.length - 1);
  const index = autoAdvance
    ? nextPlayableCardIndex(snapshot.cards, safeRequested)
    : hasPlayableCard(snapshot.cards[safeRequested])
      ? safeRequested
      : null;

  if (index === null) {
    return {
      status: "error",
      deck: snapshot,
      cardIndex: safeRequested,
      segmentIndex: 0,
      autoAdvance,
      speed: state.speed,
      error: "unavailable"
    };
  }

  return {
    status: "playing",
    deck: snapshot,
    cardIndex: index,
    segmentIndex: 0,
    autoAdvance,
    speed: state.speed,
    error: null
  };
}

export function advanceListen(state: ListenState): ListenState {
  if (state.status !== "playing" || !state.deck) {
    return state;
  }
  const card = state.deck.cards[state.cardIndex];
  if (!card) {
    return { ...state, status: "error", error: "unavailable" };
  }
  const segments = buildListenSegments(card);
  if (state.segmentIndex + 1 < segments.length) {
    return { ...state, segmentIndex: state.segmentIndex + 1 };
  }
  if (!state.autoAdvance) {
    return { ...state, status: "ended", error: null };
  }
  const nextIndex = nextPlayableCardIndex(state.deck.cards, state.cardIndex + 1);
  if (nextIndex === null) {
    return { ...state, status: "ended", error: null };
  }
  return {
    ...state,
    cardIndex: nextIndex,
    segmentIndex: 0,
    error: null
  };
}

export function pauseListen(state: ListenState): ListenState {
  if (state.status !== "playing" || !state.deck) {
    return state;
  }
  return { ...state, status: "paused" };
}

export function resumeListen(state: ListenState): ListenState {
  if (state.status !== "paused" || !state.deck) {
    return state;
  }
  const segments = currentListenSegments(state);
  if (segments.length === 0) {
    return { ...state, status: "error", error: "unavailable" };
  }
  return {
    ...state,
    status: "playing",
    segmentIndex: Math.min(state.segmentIndex, segments.length - 1),
    error: null
  };
}

export function retryListen(state: ListenState): ListenState {
  if (state.status !== "error" || !state.deck) {
    return state;
  }
  const segments = currentListenSegments(state);
  if (segments.length === 0) {
    return state;
  }
  return {
    ...state,
    status: "playing",
    segmentIndex: Math.min(state.segmentIndex, segments.length - 1),
    error: null
  };
}

export function nextListenCard(state: ListenState): ListenState {
  if (!state.deck) {
    return state;
  }
  const nextIndex = nextPlayableCardIndex(state.deck.cards, state.cardIndex + 1);
  if (nextIndex === null) {
    return state;
  }
  return {
    ...state,
    status: "playing",
    cardIndex: nextIndex,
    segmentIndex: 0,
    error: null
  };
}

export function previousListenCard(state: ListenState): ListenState {
  if (!state.deck) {
    return state;
  }
  const previousIndex = previousPlayableCardIndex(state.deck.cards, state.cardIndex - 1);
  if (previousIndex === null) {
    return state;
  }
  return {
    ...state,
    status: "playing",
    cardIndex: previousIndex,
    segmentIndex: 0,
    error: null
  };
}

export function stopListen(state: ListenState): ListenState {
  return initialListenState(state.speed);
}

export function setListenSpeed(state: ListenState, speed: number): ListenState {
  if (!isListenSpeed(speed) || state.speed === speed) {
    return state;
  }
  return { ...state, speed };
}

export function failListen(state: ListenState, error: ListenError): ListenState {
  return { ...state, status: "error", error };
}

export function currentListenCard(state: ListenState): ListenCard | null {
  if (!state.deck) {
    return null;
  }
  return state.deck.cards[state.cardIndex] ?? null;
}

export function currentListenSegments(state: ListenState): ListenSegment[] {
  const card = currentListenCard(state);
  if (!card) {
    return [];
  }
  return buildListenSegments(card);
}

export function currentListenSegment(state: ListenState): ListenSegment | null {
  return currentListenSegments(state)[state.segmentIndex] ?? null;
}

export function canListenNext(state: ListenState): boolean {
  if (!state.deck) {
    return false;
  }
  return nextPlayableCardIndex(state.deck.cards, state.cardIndex + 1) !== null;
}

export function canListenPrevious(state: ListenState): boolean {
  if (!state.deck) {
    return false;
  }
  return previousPlayableCardIndex(state.deck.cards, state.cardIndex - 1) !== null;
}

export function isListenSessionForDeck(state: ListenState, deckId: string): boolean {
  return state.deck?.id === deckId && state.status !== "idle";
}
