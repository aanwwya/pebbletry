export type CardStatus = "new" | "known" | "needs_revision";
export type Rating = "known" | "again";
export type FlagReason = "answer_wrong" | "excerpt_unsupported";
export type CompanionPose = "idle" | "thinking" | "cheer" | "rest";

export interface Consent {
  age_18_plus: boolean;
  third_party_processing: boolean;
  data_storage: boolean;
  policy_version: string;
  accepted_at: string;
}

export interface Account {
  id: string;
  email: string;
  timezone: string;
  created_at: string;
  consent: Consent | null;
  activated: boolean;
}

export interface AuthResponse {
  token: string;
  account: Account;
}

export interface StatusCounts {
  new: number;
  known: number;
  needs_revision: number;
}

export interface Card {
  id: string;
  order_index: number;
  question: string;
  answer: string;
  source_excerpt: string;
  status: CardStatus;
  flagged: boolean;
  last_rated_at: string | null;
}

export interface DeckSummary {
  id: string;
  title: string;
  created_at: string;
  card_count: number;
  status_counts: StatusCounts;
  flagged_count: number;
  active_session_id: string | null;
}

export interface DeckDetail extends DeckSummary {
  cards: Card[];
}

export interface RevisionSummary {
  unique_cards: number;
  total_ratings: number;
  first_pass_known: number;
  first_pass_again: number;
  cards_needing_revision: number;
  duration_seconds: number;
  companion_message: string;
}

export interface RevisionSession {
  id: string;
  deck_id: string;
  deck_title: string;
  status: "active" | "completed";
  queue_length: number;
  answered_count: number;
  current_step: number | null;
  current_card: Card | null;
  started_at: string;
  completed_at: string | null;
  summary: RevisionSummary | null;
}

export interface HistoryRevisionItem {
  id: string;
  session_id: string;
  deck_id: string;
  deck_title: string;
  card_id: string;
  question: string;
  rating: Rating;
  occurred_at: string;
}

export interface HistoryPomodoroItem {
  id: string;
  started_at: string;
  completed_at: string;
  focus_seconds: number;
  break_seconds: number;
}

export interface History {
  revision_events: HistoryRevisionItem[];
  pomodoro_sessions: HistoryPomodoroItem[];
}

export interface PomodoroPayload {
  client_session_id: string;
  started_at: string;
  completed_at: string;
  focus_seconds: number;
  break_seconds: number;
}

export interface PomodoroSession extends PomodoroPayload {
  id: string;
}

export interface MaterialSubmission {
  pastedText?: string;
  title?: string;
  file?: {
    uri: string;
    name: string;
    type: string;
    size?: number;
  };
}

export type HistoryEntry =
  | { kind: "revision"; id: string; at: string; item: HistoryRevisionItem }
  | { kind: "pomodoro"; id: string; at: string; item: HistoryPomodoroItem };
