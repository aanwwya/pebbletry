import {
  BREAK_MS,
  BREAK_SECONDS,
  FOCUS_MS,
  FOCUS_SECONDS,
  endFocus,
  initialFocusState,
  isFocusTimerState,
  pauseFocus,
  resumeFocus,
  secondsLeft,
  startFocus,
  tickFocus,
  toPomodoroPayload
} from "@/lib/focusTimer";

const T0 = 1_800_000_000_000;

describe("focusTimer", () => {
  it("starts idle with a full 25 minute focus stretch", () => {
    const state = initialFocusState();
    expect(state.phase).toBe("idle");
    expect(state.running).toBe(false);
    expect(secondsLeft(state)).toBe(FOCUS_SECONDS);
    expect(toPomodoroPayload(state)).toBeNull();
  });

  it("runs a focus phase and counts down from timestamps", () => {
    const started = startFocus(T0);
    expect(started.phase).toBe("focus");
    expect(started.running).toBe(true);
    expect(started.phaseEndsAt).toBe(T0 + FOCUS_MS);

    const midway = tickFocus(started, T0 + 60_000);
    expect(midway.phase).toBe("focus");
    expect(midway.remainingMs).toBe(FOCUS_MS - 60_000);
    expect(secondsLeft(midway)).toBe(24 * 60);
  });

  it("moves from focus to break exactly at the focus boundary", () => {
    const started = startFocus(T0);
    const atBoundary = tickFocus(started, T0 + FOCUS_MS);
    expect(atBoundary.phase).toBe("break");
    expect(atBoundary.running).toBe(true);
    expect(atBoundary.remainingMs).toBe(BREAK_MS);
    expect(atBoundary.phaseEndsAt).toBe(T0 + FOCUS_MS + BREAK_MS);
  });

  it("completes after 25 minutes plus a 5 minute break", () => {
    const started = startFocus(T0);
    const inBreak = tickFocus(started, T0 + FOCUS_MS + 120_000);
    expect(inBreak.phase).toBe("break");
    expect(secondsLeft(inBreak)).toBe(180);

    const done = tickFocus(inBreak, T0 + FOCUS_MS + BREAK_MS + 5_000);
    expect(done.phase).toBe("complete");
    expect(done.running).toBe(false);
    expect(done.remainingMs).toBe(0);
    expect(done.phaseEndsAt).toBeNull();

    const payload = toPomodoroPayload(done);
    expect(payload).not.toBeNull();
    expect(payload?.started_at).toBe(new Date(T0).toISOString());
    expect(payload?.completed_at).toBe(
      new Date(T0 + FOCUS_MS + BREAK_MS).toISOString()
    );
    expect(payload?.focus_seconds).toBe(FOCUS_SECONDS);
    expect(payload?.break_seconds).toBe(BREAK_SECONDS);
    expect(payload?.client_session_id.length).toBeGreaterThanOrEqual(8);
  });

  it("finishes a fully elapsed session when the app returns late", () => {
    const started = startFocus(T0);
    const muchLater = tickFocus(started, T0 + FOCUS_MS + BREAK_MS + 3_600_000);
    expect(muchLater.phase).toBe("complete");
    expect(muchLater.completedAt).toBe(T0 + FOCUS_MS + BREAK_MS);
  });

  it("pauses without losing remaining time and resumes from that point", () => {
    const started = startFocus(T0);
    const paused = pauseFocus(started, T0 + 5 * 60_000);
    expect(paused.running).toBe(false);
    expect(paused.phaseEndsAt).toBeNull();
    expect(paused.remainingMs).toBe(FOCUS_MS - 5 * 60_000);
    expect(tickFocus(paused, T0 + 10 * 60_000)).toBe(paused);

    const resumeAt = T0 + 60 * 60_000;
    const resumed = resumeFocus(paused, resumeAt);
    expect(resumed.running).toBe(true);
    expect(resumed.phaseEndsAt).toBe(resumeAt + paused.remainingMs);

    const inBreak = tickFocus(resumed, resumeAt + paused.remainingMs);
    expect(inBreak.phase).toBe("break");
    expect(inBreak.sessionStartedAt).toBe(T0);
    const done = tickFocus(inBreak, resumeAt + paused.remainingMs + BREAK_MS);
    expect(done.phase).toBe("complete");
  });

  it("ignores resume when the timer is already running", () => {
    const started = startFocus(T0);
    expect(resumeFocus(started, T0 + 1000)).toBe(started);
  });

  it("resets cleanly when a session ends early", () => {
    const started = startFocus(T0);
    const ended = endFocus();
    expect(ended).toEqual(initialFocusState());
    expect(toPomodoroPayload(started)).toBeNull();
  });

  it("validates persisted timer shapes", () => {
    expect(isFocusTimerState(initialFocusState())).toBe(true);
    expect(isFocusTimerState(startFocus(T0))).toBe(true);
    expect(isFocusTimerState(null)).toBe(false);
    expect(isFocusTimerState({})).toBe(false);
    expect(isFocusTimerState({ ...initialFocusState(), phase: "unknown" })).toBe(false);
    expect(isFocusTimerState({ ...initialFocusState(), remainingMs: "1500" })).toBe(false);
    expect(
      isFocusTimerState({ ...initialFocusState(), remainingMs: Number.NaN })
    ).toBe(false);
  });
});
