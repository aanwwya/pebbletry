import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { AppState } from "react-native";
import * as Speech from "expo-speech";

import {
  ListenDeck,
  ListenSpeed,
  ListenState,
  advanceListen,
  currentListenSegment,
  failListen,
  initialListenState,
  nextListenCard,
  pauseListen,
  previousListenCard,
  resumeListen,
  retryListen,
  setListenSpeed,
  startListen,
  stopListen
} from "@/lib/listen";

interface ListenContextValue {
  state: ListenState;
  playAll: (deck: ListenDeck) => void;
  playCard: (deck: ListenDeck, cardIndex: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  stopDeck: (deckId: string) => void;
  next: () => void;
  previous: () => void;
  setSpeed: (speed: ListenSpeed) => void;
  retry: () => void;
}

const ListenContext = createContext<ListenContextValue | null>(null);

export function ListenProvider({
  children,
  enabled = true
}: {
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const [state, setState] = useState<ListenState>(() => initialListenState());
  const stateRef = useRef(state);
  const tokenRef = useRef(0);

  const commit = useCallback((update: (current: ListenState) => ListenState) => {
    const current = stateRef.current;
    const next = update(current);
    if (next === current) {
      return;
    }
    stateRef.current = next;
    setState(next);
  }, []);

  const cancelSpeech = useCallback(async () => {
    tokenRef.current += 1;
    try {
      await Speech.stop();
    } catch {
      // Speech may be unavailable on the current device.
    }
  }, []);

  const startSession = useCallback(
    (deck: ListenDeck, cardIndex: number, autoAdvance: boolean) => {
      void cancelSpeech();
      commit((current) => startListen(current, deck, { cardIndex, autoAdvance }));
    },
    [cancelSpeech, commit]
  );

  const playAll = useCallback(
    (deck: ListenDeck) => {
      startSession(deck, 0, true);
    },
    [startSession]
  );

  const playCard = useCallback(
    (deck: ListenDeck, cardIndex: number) => {
      startSession(deck, cardIndex, false);
    },
    [startSession]
  );

  const pause = useCallback(() => {
    if (stateRef.current.status !== "playing") {
      return;
    }
    void cancelSpeech();
    commit(pauseListen);
  }, [cancelSpeech, commit]);

  const resume = useCallback(() => {
    if (stateRef.current.status !== "paused") {
      return;
    }
    commit(resumeListen);
  }, [commit]);

  const retry = useCallback(() => {
    if (stateRef.current.status !== "error") {
      return;
    }
    void cancelSpeech();
    commit(retryListen);
  }, [cancelSpeech, commit]);

  const stop = useCallback(() => {
    const current = stateRef.current;
    if (!current.deck && current.status === "idle") {
      return;
    }
    void cancelSpeech();
    commit(stopListen);
  }, [cancelSpeech, commit]);

  const stopDeck = useCallback(
    (deckId: string) => {
      if (stateRef.current.deck?.id !== deckId) {
        return;
      }
      stop();
    },
    [stop]
  );

  const next = useCallback(() => {
    const current = stateRef.current;
    const nextState = nextListenCard(current);
    if (nextState === current) {
      return;
    }
    void cancelSpeech();
    commit(() => nextState);
  }, [cancelSpeech, commit]);

  const previous = useCallback(() => {
    const current = stateRef.current;
    const previousState = previousListenCard(current);
    if (previousState === current) {
      return;
    }
    void cancelSpeech();
    commit(() => previousState);
  }, [cancelSpeech, commit]);

  const setSpeed = useCallback(
    (speed: ListenSpeed) => {
      const current = stateRef.current;
      if (current.speed === speed) {
        return;
      }
      if (current.status === "playing") {
        void cancelSpeech();
      }
      commit((latest) => setListenSpeed(latest, speed));
    },
    [cancelSpeech, commit]
  );

  useEffect(() => {
    if (state.status !== "playing" || !state.deck) {
      return;
    }
    const segment = currentListenSegment(state);
    if (!segment) {
      commit((current) => failListen(current, "unavailable"));
      return;
    }

    let cancelled = false;
    tokenRef.current += 1;
    const token = tokenRef.current;

    const handleDone = () => {
      if (cancelled || tokenRef.current !== token) {
        return;
      }
      commit(advanceListen);
    };

    const handleStopped = () => {
      if (cancelled || tokenRef.current !== token) {
        return;
      }
      if (stateRef.current.status === "playing") {
        commit(pauseListen);
      }
    };

    const handleError = () => {
      if (cancelled || tokenRef.current !== token) {
        return;
      }
      commit((current) => failListen(current, "failed"));
    };

    void (async () => {
      try {
        await Speech.stop();
      } catch {
        // Speech may be unavailable on the current device.
      }
      if (cancelled || tokenRef.current !== token) {
        return;
      }
      try {
        Speech.speak(segment.text, {
          rate: state.speed,
          useApplicationAudioSession: false,
          onDone: handleDone,
          onStopped: handleStopped,
          onError: handleError
        });
      } catch {
        handleError();
      }
    })();

    return () => {
      cancelled = true;
      if (tokenRef.current === token) {
        tokenRef.current += 1;
      }
    };
  }, [state, commit]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState !== "active") {
        pause();
      }
    });
    return () => subscription.remove();
  }, [pause]);

  useEffect(() => {
    if (enabled) {
      return;
    }
    stop();
  }, [enabled, stop]);

  useEffect(() => {
    return () => {
      tokenRef.current += 1;
      void Speech.stop().catch(() => undefined);
    };
  }, []);

  const value = useMemo<ListenContextValue>(
    () => ({
      state,
      playAll,
      playCard,
      pause,
      resume,
      stop,
      stopDeck,
      next,
      previous,
      setSpeed,
      retry
    }),
    [
      state,
      playAll,
      playCard,
      pause,
      resume,
      stop,
      stopDeck,
      next,
      previous,
      setSpeed,
      retry
    ]
  );

  return <ListenContext.Provider value={value}>{children}</ListenContext.Provider>;
}

export function useListen(): ListenContextValue {
  const context = useContext(ListenContext);
  if (!context) {
    throw new Error("useListen must be used inside ListenProvider");
  }
  return context;
}
