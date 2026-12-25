import React from "react";
import { AppState, AppStateStatus } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Speech from "expo-speech";

import { ListenProvider, useListen } from "@/listen";
import { ListenDeck } from "@/lib/listen";

interface CapturedSpeechOptions {
  rate?: number;
  useApplicationAudioSession?: boolean;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: () => void;
}

const speakMock = Speech.speak as jest.Mock;
const stopMock = Speech.stop as jest.Mock;

function makeDeck(id = "deck-1", title = "Cell biology"): ListenDeck {
  return {
    id,
    title,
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

function wrapper({ children }: { children: React.ReactNode }) {
  return <ListenProvider enabled>{children}</ListenProvider>;
}

async function nextSpeech(callNumber: number): Promise<CapturedSpeechOptions> {
  await waitFor(() => expect(speakMock).toHaveBeenCalledTimes(callNumber));
  return speakMock.mock.calls[callNumber - 1][1] as CapturedSpeechOptions;
}

describe("ListenProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reads the question, the answer, then the next Card in order", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });
    const deck = makeDeck();

    await act(() => {
      result.current.playAll(deck);
    });

    const first = await nextSpeech(1);
    expect(speakMock.mock.calls[0][0]).toBe("Question. What is ATP?");
    expect(first.rate).toBe(1);
    expect(first.useApplicationAudioSession).toBe(false);
    expect(result.current.state.status).toBe("playing");
    expect(result.current.state.autoAdvance).toBe(true);

    await act(() => {
      first.onDone?.();
    });

    const second = await nextSpeech(2);
    expect(speakMock.mock.calls[1][0]).toBe(
      "Answer. ATP carries usable energy inside the cell."
    );

    await act(() => {
      second.onDone?.();
    });

    await nextSpeech(3);
    expect(speakMock.mock.calls[2][0]).toBe("Question. What is DNA?");
    expect(result.current.state.cardIndex).toBe(1);
    expect(result.current.state.segmentIndex).toBe(0);
  });

  it("stops after one Card when a single Card is played", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playCard(makeDeck(), 0);
    });

    const question = await nextSpeech(1);
    expect(result.current.state.autoAdvance).toBe(false);
    await act(() => {
      question.onDone?.();
    });

    const answer = await nextSpeech(2);
    expect(speakMock.mock.calls[1][0]).toBe(
      "Answer. ATP carries usable energy inside the cell."
    );
    await act(() => {
      answer.onDone?.();
    });

    await waitFor(() => expect(result.current.state.status).toBe("ended"));
    expect(result.current.state.cardIndex).toBe(0);
    expect(speakMock).toHaveBeenCalledTimes(2);
  });

  it("pauses by stopping speech and resumes the current segment", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playAll(makeDeck());
    });
    const question = await nextSpeech(1);
    await act(() => {
      question.onDone?.();
    });
    await nextSpeech(2);

    await act(() => {
      result.current.pause();
    });
    expect(result.current.state.status).toBe("paused");
    expect(result.current.state.segmentIndex).toBe(1);
    expect(stopMock).toHaveBeenCalledTimes(4);
    expect(speakMock).toHaveBeenCalledTimes(2);

    await act(() => {
      result.current.resume();
    });
    await nextSpeech(3);
    expect(speakMock.mock.calls[2][0]).toBe(
      "Answer. ATP carries usable energy inside the cell."
    );
    expect(result.current.state.status).toBe("playing");
    expect(result.current.state.segmentIndex).toBe(1);
    expect(stopMock.mock.invocationCallOrder[stopMock.mock.calls.length - 1]).toBeLessThan(
      speakMock.mock.invocationCallOrder[2]
    );
  });

  it("ignores stale callbacks after moving to another Card", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playAll(makeDeck());
    });
    const first = await nextSpeech(1);

    await act(() => {
      result.current.next();
    });
    await nextSpeech(2);
    expect(speakMock.mock.calls[1][0]).toBe("Question. What is DNA?");
    expect(result.current.state.cardIndex).toBe(1);

    await act(async () => {
      first.onDone?.();
    });
    expect(result.current.state.cardIndex).toBe(1);
    expect(result.current.state.segmentIndex).toBe(0);
    expect(speakMock).toHaveBeenCalledTimes(2);
  });

  it("restarts the current segment at the new speed", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playAll(makeDeck());
    });
    const first = await nextSpeech(1);
    expect(first.rate).toBe(1);

    await act(() => {
      result.current.setSpeed(1.25);
    });
    const faster = await nextSpeech(2);
    expect(faster.rate).toBe(1.25);
    expect(speakMock.mock.calls[1][0]).toBe(speakMock.mock.calls[0][0]);
    expect(result.current.state.speed).toBe(1.25);
  });

  it("pauses in the background and waits for an explicit resume", async () => {
    let appStateHandler: ((state: AppStateStatus) => void) | null = null;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      appStateHandler = handler as unknown as (state: AppStateStatus) => void;
      return {
        remove: jest.fn()
      } as unknown as ReturnType<typeof AppState.addEventListener>;
    });

    const { result } = await renderHook(() => useListen(), { wrapper });
    await act(() => {
      result.current.playAll(makeDeck());
    });
    await nextSpeech(1);

    const emit = (next: AppStateStatus) => {
      if (!appStateHandler) {
        throw new Error("AppState listener was not registered");
      }
      appStateHandler(next);
    };

    await act(() => {
      emit("background");
    });
    await waitFor(() => expect(result.current.state.status).toBe("paused"));
    expect(speakMock).toHaveBeenCalledTimes(1);

    await act(() => {
      emit("active");
    });
    expect(result.current.state.status).toBe("paused");
    expect(speakMock).toHaveBeenCalledTimes(1);

    await act(() => {
      result.current.resume();
    });
    await nextSpeech(2);
    expect(speakMock.mock.calls[1][0]).toBe("Question. What is ATP?");
    expect(result.current.state.status).toBe("playing");
  });

  it("reports a speech error and retries the current segment", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playAll(makeDeck());
    });
    const first = await nextSpeech(1);

    await act(() => {
      first.onError?.();
    });
    expect(result.current.state.status).toBe("error");
    expect(result.current.state.error).toBe("failed");
    expect(speakMock).toHaveBeenCalledTimes(1);

    await act(() => {
      result.current.retry();
    });
    await nextSpeech(2);
    expect(speakMock.mock.calls[1][0]).toBe("Question. What is ATP?");
    expect(result.current.state.status).toBe("playing");
    expect(result.current.state.error).toBeNull();
  });

  it("reports an empty Deck without calling speech", async () => {
    const { result } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.playAll({ id: "empty", title: "Empty", cards: [] });
    });

    expect(result.current.state.status).toBe("error");
    expect(result.current.state.error).toBe("empty");
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("stops when the user stops and when the provider unmounts", async () => {
    const { result, unmount } = await renderHook(() => useListen(), { wrapper });

    await act(() => {
      result.current.setSpeed(1.5);
      result.current.playAll(makeDeck());
    });
    const first = await nextSpeech(1);
    expect(first.rate).toBe(1.5);

    await act(() => {
      result.current.stop();
    });
    expect(result.current.state.status).toBe("idle");
    expect(result.current.state.deck).toBeNull();
    expect(result.current.state.speed).toBe(1.5);

    await act(() => {
      result.current.playAll(makeDeck("deck-2", "Second Deck"));
    });
    await nextSpeech(2);
    const callsBeforeUnmount = stopMock.mock.calls.length;
    await unmount();
    expect(stopMock.mock.calls.length).toBeGreaterThan(callsBeforeUnmount);
  });
});
