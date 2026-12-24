import { PomodoroPayload } from "@/types";

export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;
export const FOCUS_MS = FOCUS_SECONDS * 1000;
export const BREAK_MS = BREAK_SECONDS * 1000;

export type FocusPhase = "idle" | "focus" | "break" | "complete";

export interface FocusTimerState {
  phase: FocusPhase;
  running: boolean;
  remainingMs: number;
  phaseEndsAt: number | null;
  sessionStartedAt: number | null;
  completedAt: number | null;
}

export function initialFocusState(): FocusTimerState {
  return {
    phase: "idle",
    running: false,
    remainingMs: FOCUS_MS,
    phaseEndsAt: null,
    sessionStartedAt: null,
    completedAt: null
  };
}

export function startFocus(now: number): FocusTimerState {
  return {
    phase: "focus",
    running: true,
    remainingMs: FOCUS_MS,
    phaseEndsAt: now + FOCUS_MS,
    sessionStartedAt: now,
    completedAt: null
  };
}

export function completeState(state: FocusTimerState, completedAt: number): FocusTimerState {
  return {
    ...state,
    phase: "complete",
    running: false,
    remainingMs: 0,
    phaseEndsAt: null,
    completedAt
  };
}

export function tickFocus(state: FocusTimerState, now: number): FocusTimerState {
  if (!state.running || state.phaseEndsAt === null) {
    return state;
  }
  if (now < state.phaseEndsAt) {
    const remainingMs = state.phaseEndsAt - now;
    return remainingMs === state.remainingMs ? state : { ...state, remainingMs };
  }
  if (state.phase === "focus") {
    const breakEndsAt = state.phaseEndsAt + BREAK_MS;
    if (now >= breakEndsAt) {
      return completeState(state, breakEndsAt);
    }
    return {
      ...state,
      phase: "break",
      phaseEndsAt: breakEndsAt,
      remainingMs: breakEndsAt - now
    };
  }
  return completeState(state, state.phaseEndsAt);
}

export function pauseFocus(state: FocusTimerState, now: number): FocusTimerState {
  const current = tickFocus(state, now);
  if (!current.running || current.phaseEndsAt === null) {
    return current;
  }
  return {
    ...current,
    running: false,
    remainingMs: Math.max(0, current.phaseEndsAt - now),
    phaseEndsAt: null
  };
}

export function resumeFocus(state: FocusTimerState, now: number): FocusTimerState {
  if (state.running || state.phaseEndsAt !== null) {
    return state;
  }
  if (state.phase !== "focus" && state.phase !== "break") {
    return state;
  }
  return {
    ...state,
    running: true,
    phaseEndsAt: now + state.remainingMs
  };
}

export function endFocus(): FocusTimerState {
  return initialFocusState();
}

export function secondsLeft(state: FocusTimerState): number {
  return Math.max(0, Math.ceil(state.remainingMs / 1000));
}

export function phaseTotalSeconds(state: FocusTimerState): number {
  if (state.phase === "break") {
    return BREAK_SECONDS;
  }
  return FOCUS_SECONDS;
}

export function isFocusTimerState(value: unknown): value is FocusTimerState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  const phases = ["idle", "focus", "break", "complete"];
  if (typeof record.phase !== "string" || !phases.includes(record.phase)) {
    return false;
  }
  if (typeof record.running !== "boolean") {
    return false;
  }
  if (
    typeof record.remainingMs !== "number" ||
    !Number.isFinite(record.remainingMs) ||
    record.remainingMs < 0
  ) {
    return false;
  }
  const nullableNumbers = [
    record.phaseEndsAt,
    record.sessionStartedAt,
    record.completedAt
  ];
  return nullableNumbers.every(
    (item) => item === null || (typeof item === "number" && Number.isFinite(item))
  );
}

export function toPomodoroPayload(state: FocusTimerState): PomodoroPayload | null {
  if (state.phase !== "complete" || state.sessionStartedAt === null || state.completedAt === null) {
    return null;
  }
  return {
    client_session_id: `pomodoro_${state.sessionStartedAt}`,
    started_at: new Date(state.sessionStartedAt).toISOString(),
    completed_at: new Date(state.completedAt).toISOString(),
    focus_seconds: FOCUS_SECONDS,
    break_seconds: BREAK_SECONDS
  };
}
