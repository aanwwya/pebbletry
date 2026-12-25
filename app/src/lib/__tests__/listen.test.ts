import {
  LISTEN_SEGMENT_LIMIT,
  LISTEN_SPEEDS,
  ListenDeck,
  ListenState,
  advanceListen,
  buildListenSegments,
  canListenNext,
  canListenPrevious,
  currentListenCard,
  currentListenSegment,
  failListen,
  initialListenState,
  isListenSessionForDeck,
  nextListenCard,
  pauseListen,
  previousListenCard,
  resumeListen,
  retryListen,
  setListenSpeed,
  startListen,
  stopListen
} from "@/lib/listen";

function makeDeck(): ListenDeck {
  return {
    id: "deck-1",
    title: "Cell biology",
    cards: [
      {
        question: "What is ATP?",
        answer: "ATP carries usable energy inside the cell."
      },
      {
        question: "What is DNA?",
        answer: "DNA stores inherited information."
      }
    ]
  };
}

function playingState(autoAdvance = true): ListenState {
  return startListen(initialListenState(), makeDeck(), { autoAdvance });
}

describe("listen segments", () => {
  it("builds labeled question and answer segments with normalized spacing", () => {
    const segments = buildListenSegments({
      question: "  What   is ATP? ",
      answer: "ATP carries energy"
    });
    expect(segments).toEqual([
      { kind: "question", text: "Question. What is ATP?" },
      { kind: "answer", text: "Answer. ATP carries energy." }
    ]);
  });

  it("skips empty fields", () => {
    expect(buildListenSegments({ question: "   ", answer: "" })).toEqual([]);
    expect(buildListenSegments({ question: "", answer: "Only an answer." })).toEqual([
      { kind: "answer", text: "Answer. Only an answer." }
    ]);
  });

  it("splits long text into chunks that stay within the segment limit", () => {
    const answer = Array.from({ length: 80 }, (_, index) => `detail${index}`).join(" ");
    const segments = buildListenSegments({ question: "Why?", answer }, 120);
    expect(segments.length).toBeGreaterThan(1);
    expect(segments[0].text).toBe("Question. Why?");
    expect(segments[1].text.startsWith("Answer. ")).toBe(true);
    for (const segment of segments) {
      expect(segment.text.length).toBeLessThanOrEqual(120);
    }
    expect(segments.map((segment) => segment.text).join(" ")).toContain("detail79");
  });

  it("uses the default segment limit", () => {
    const longAnswer = "word ".repeat(1400);
    const segments = buildListenSegments({ question: "Q?", answer: longAnswer });
    for (const segment of segments) {
      expect(segment.text.length).toBeLessThanOrEqual(LISTEN_SEGMENT_LIMIT);
    }
  });
});

describe("listen state", () => {
  it("starts idle at normal speed", () => {
    const state = initialListenState();
    expect(state.status).toBe("idle");
    expect(state.deck).toBeNull();
    expect(state.speed).toBe(1);
    expect(state.autoAdvance).toBe(true);
    expect(LISTEN_SPEEDS).toEqual([0.75, 1, 1.25, 1.5]);
  });

  it("starts a Deck from the first Card and keeps a snapshot", () => {
    const deck = makeDeck();
    const state = startListen(initialListenState(), deck);
    expect(state.status).toBe("playing");
    expect(state.cardIndex).toBe(0);
    expect(state.segmentIndex).toBe(0);
    expect(state.autoAdvance).toBe(true);
    expect(state.error).toBeNull();
    expect(state.deck).not.toBe(deck);

    deck.title = "Changed";
    deck.cards[0].question = "Changed question";
    expect(state.deck?.title).toBe("Cell biology");
    expect(state.deck?.cards[0].question).toBe("What is ATP?");
  });

  it("starts a single Card without automatic advance", () => {
    const state = startListen(initialListenState(), makeDeck(), {
      cardIndex: 1,
      autoAdvance: false
    });
    expect(state.status).toBe("playing");
    expect(state.cardIndex).toBe(1);
    expect(state.autoAdvance).toBe(false);
  });

  it("reports an empty Deck", () => {
    const state = startListen(initialListenState(), {
      id: "empty",
      title: "Empty",
      cards: []
    });
    expect(state.status).toBe("error");
    expect(state.error).toBe("empty");
    expect(state.deck?.cards).toEqual([]);
  });

  it("reports a Card with no text in single mode", () => {
    const state = startListen(
      initialListenState(),
      { id: "empty-card", title: "Deck", cards: [{ question: "", answer: "  " }] },
      { cardIndex: 0, autoAdvance: false }
    );
    expect(state.status).toBe("error");
    expect(state.error).toBe("unavailable");
  });

  it("skips Cards with no text when playing a Deck", () => {
    const state = startListen(initialListenState(), {
      id: "mixed",
      title: "Mixed",
      cards: [
        { question: "", answer: "" },
        { question: "Second question?", answer: "Second answer." }
      ]
    });
    expect(state.status).toBe("playing");
    expect(state.cardIndex).toBe(1);
  });

  it("clamps a requested Card index", () => {
    const state = startListen(initialListenState(), makeDeck(), {
      cardIndex: 99,
      autoAdvance: false
    });
    expect(state.cardIndex).toBe(1);
  });

  it("advances from the question to the answer", () => {
    const first = playingState();
    const second = advanceListen(first);
    expect(second.cardIndex).toBe(0);
    expect(second.segmentIndex).toBe(1);
    expect(currentListenSegment(second)?.kind).toBe("answer");
  });

  it("advances to the next Card when playing a Deck", () => {
    const question = playingState(true);
    const answer = advanceListen(question);
    const nextCard = advanceListen(answer);
    expect(nextCard.cardIndex).toBe(1);
    expect(nextCard.segmentIndex).toBe(0);
    expect(nextCard.status).toBe("playing");
    expect(currentListenSegment(nextCard)?.kind).toBe("question");
  });

  it("ends a single Card after its answer", () => {
    const question = playingState(false);
    const answer = advanceListen(question);
    const ended = advanceListen(answer);
    expect(ended.status).toBe("ended");
    expect(ended.cardIndex).toBe(0);
    expect(ended.error).toBeNull();
  });

  it("ends a Deck after the final answer", () => {
    const question = startListen(initialListenState(), makeDeck(), {
      cardIndex: 1,
      autoAdvance: true
    });
    const answer = advanceListen(question);
    const ended = advanceListen(answer);
    expect(ended.status).toBe("ended");
    expect(ended.cardIndex).toBe(1);
    expect(currentListenSegment(ended)?.kind).toBe("answer");
  });

  it("ignores advancing when playback is not active", () => {
    const paused = pauseListen(playingState());
    expect(advanceListen(paused)).toBe(paused);
    const idle = initialListenState();
    expect(advanceListen(idle)).toBe(idle);
  });

  it("pauses and resumes at the same Card and segment", () => {
    const playing = playingState();
    const answer = advanceListen(playing);
    const paused = pauseListen(answer);
    expect(paused.status).toBe("paused");
    expect(paused.cardIndex).toBe(0);
    expect(paused.segmentIndex).toBe(1);
    expect(pauseListen(paused)).toBe(paused);

    const resumed = resumeListen(paused);
    expect(resumed.status).toBe("playing");
    expect(resumed.cardIndex).toBe(0);
    expect(resumed.segmentIndex).toBe(1);
    expect(resumeListen(resumed)).toBe(resumed);
  });

  it("fails to resume when the current Card has no text", () => {
    const paused: ListenState = {
      ...playingState(),
      status: "paused",
      deck: { id: "empty", title: "Empty", cards: [{ question: "", answer: "" }] }
    };
    const resumed = resumeListen(paused);
    expect(resumed.status).toBe("error");
    expect(resumed.error).toBe("unavailable");
  });

  it("moves to the next and previous playable Card", () => {
    const first = playingState();
    expect(canListenPrevious(first)).toBe(false);
    expect(canListenNext(first)).toBe(true);

    const second = nextListenCard(first);
    expect(second.cardIndex).toBe(1);
    expect(second.segmentIndex).toBe(0);
    expect(second.status).toBe("playing");
    expect(canListenNext(second)).toBe(false);
    expect(canListenPrevious(second)).toBe(true);

    const back = previousListenCard(second);
    expect(back.cardIndex).toBe(0);
    expect(back.segmentIndex).toBe(0);
    expect(previousListenCard(back)).toBe(back);
    expect(nextListenCard(second)).toBe(second);
  });

  it("preserves auto advance when moving between Cards", () => {
    const single = startListen(initialListenState(), makeDeck(), {
      cardIndex: 0,
      autoAdvance: false
    });
    expect(nextListenCard(single).autoAdvance).toBe(false);
  });

  it("skips empty Cards when moving between Cards", () => {
    const state = startListen(initialListenState(), {
      id: "skip",
      title: "Skip",
      cards: [
        { question: "First?", answer: "First." },
        { question: "", answer: "" },
        { question: "Third?", answer: "Third." }
      ]
    });
    const third = nextListenCard(state);
    expect(third.cardIndex).toBe(2);
    const first = previousListenCard(third);
    expect(first.cardIndex).toBe(0);
  });

  it("changes speed only to supported values", () => {
    const state = playingState();
    const faster = setListenSpeed(state, 1.25);
    expect(faster.speed).toBe(1.25);
    expect(setListenSpeed(faster, 1.25)).toBe(faster);
    expect(setListenSpeed(faster, 2)).toBe(faster);
    expect(setListenSpeed(faster, Number.NaN)).toBe(faster);
  });

  it("keeps the selected speed when stopped", () => {
    const faster = setListenSpeed(playingState(), 0.75);
    const stopped = stopListen(faster);
    expect(stopped.status).toBe("idle");
    expect(stopped.deck).toBeNull();
    expect(stopped.speed).toBe(0.75);
  });

  it("records failures and retries the current segment", () => {
    const playing = playingState();
    const failed = failListen(playing, "failed");
    expect(failed.status).toBe("error");
    expect(failed.error).toBe("failed");
    expect(currentListenSegment(failed)).not.toBeNull();

    const retried = retryListen(failed);
    expect(retried.status).toBe("playing");
    expect(retried.error).toBeNull();
    expect(retryListen(playing)).toBe(playing);
  });

  it("exposes the current Card and segment selectors", () => {
    const playing = playingState();
    expect(currentListenCard(playing)?.question).toBe("What is ATP?");
    expect(currentListenSegment(playing)?.kind).toBe("question");
    expect(isListenSessionForDeck(playing, "deck-1")).toBe(true);
    expect(isListenSessionForDeck(playing, "other")).toBe(false);
    expect(isListenSessionForDeck(initialListenState(), "deck-1")).toBe(false);

    const stopped = stopListen(playing);
    expect(currentListenCard(stopped)).toBeNull();
    expect(currentListenSegment(stopped)).toBeNull();
  });
});
