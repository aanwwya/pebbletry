import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, AppState, StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import Svg, { Circle } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { invalidateLearningData } from "@/hooks";
import {
  endFocus,
  phaseTotalSeconds,
  initialFocusState,
  pauseFocus,
  resumeFocus,
  secondsLeft,
  startFocus,
  tickFocus,
  toPomodoroPayload,
  FocusTimerState
} from "@/lib/focusTimer";
import { formatClock } from "@/lib/format";
import {
  cancelScheduledNotification,
  ensureNotificationPermission,
  schedulePhaseEndNotification
} from "@/lib/notifications";
import {
  enqueuePendingPomodoro,
  syncPendingPomodoros
} from "@/lib/pomodoroQueue";
import { colors, radius, softShadow, spacing } from "@/theme";
import {
  AppText,
  Badge,
  BadgeTone,
  Button,
  Screen,
  Surface
} from "@/components/ui";
import { FormNote } from "@/components/PasswordInput";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PebbleCompanion } from "@/components/PebbleCompanion";
import { CompanionPose } from "@/types";

const DIAL_SIZE = 244;
const DIAL_STROKE = 11;
const DIAL_RADIUS = (DIAL_SIZE - DIAL_STROKE) / 2;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

function TimerDial({ timer, label }: { timer: FocusTimerState; label: string }) {
  const totalMs = phaseTotalSeconds(timer) * 1000;
  const elapsedFraction =
    timer.phase === "idle"
      ? 0
      : timer.phase === "complete"
        ? 1
        : Math.min(1, Math.max(0, 1 - timer.remainingMs / totalMs));
  const dialColor =
    timer.phase === "break"
      ? colors.slate
      : timer.phase === "focus" && !timer.running
        ? colors.amber
        : colors.moss;
  const clock = formatClock(secondsLeft(timer));
  const caption = timer.phase === "break" ? copy.focus.breakPhase : copy.focus.focusPhase;

  return (
    <View
      style={styles.dialWrap}
      accessible
      accessibilityLabel={`${label}, ${clock} remaining`}
    >
      <Svg width={DIAL_SIZE} height={DIAL_SIZE}>
        <Circle
          cx={DIAL_SIZE / 2}
          cy={DIAL_SIZE / 2}
          r={DIAL_RADIUS}
          stroke={colors.line}
          strokeWidth={DIAL_STROKE}
          fill="none"
        />
        <Circle
          cx={DIAL_SIZE / 2}
          cy={DIAL_SIZE / 2}
          r={DIAL_RADIUS}
          stroke={dialColor}
          strokeWidth={DIAL_STROKE}
          strokeLinecap="round"
          strokeDasharray={`${DIAL_CIRCUMFERENCE} ${DIAL_CIRCUMFERENCE}`}
          strokeDashoffset={DIAL_CIRCUMFERENCE * (1 - elapsedFraction)}
          fill="none"
          transform={`rotate(-90 ${DIAL_SIZE / 2} ${DIAL_SIZE / 2})`}
        />
      </Svg>
      <View style={styles.dialCenter} pointerEvents="none">
        <AppText variant="display" style={styles.clock}>
          {clock}
        </AppText>
        <AppText variant="label" color={colors.inkSoft}>
          {caption}
        </AppText>
      </View>
    </View>
  );
}

export default function FocusScreen() {
  const { account } = useAuth();
  const queryClient = useQueryClient();
  const [timer, setTimer] = useState<FocusTimerState>(initialFocusState);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncedSessionStart, setSyncedSessionStart] = useState<number | null>(null);

  useEffect(() => {
    if (!timer.running) {
      return undefined;
    }
    const interval = setInterval(() => {
      setTimer((current) => tickFocus(current, Date.now()));
    }, 250);
    return () => clearInterval(interval);
  }, [timer.running]);

  const flushPending = useCallback(async () => {
    if (!account) {
      return;
    }
    const result = await syncPendingPomodoros();
    if (result.synced > 0) {
      void invalidateLearningData(queryClient, account.id);
    }
    setPendingCount(result.remaining);
  }, [account, queryClient]);

  useEffect(() => {
    if (!account) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const result = await syncPendingPomodoros();
      if (cancelled) {
        return;
      }
      if (result.synced > 0) {
        void invalidateLearningData(queryClient, account.id);
      }
      setPendingCount(result.remaining);
    })();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setTimer((current) => tickFocus(current, Date.now()));
        void flushPending();
      }
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [account, flushPending, queryClient]);

  useEffect(() => {
    if (timer.phase !== "complete") {
      return undefined;
    }
    const payload = toPomodoroPayload(timer);
    const sessionStart = timer.sessionStartedAt;
    if (!payload || sessionStart === null) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      await enqueuePendingPomodoro(payload);
      if (cancelled) {
        return;
      }
      const result = await syncPendingPomodoros();
      if (cancelled) {
        return;
      }
      if (account && result.synced > 0) {
        void invalidateLearningData(queryClient, account.id);
      }
      setPendingCount(result.remaining);
      setSyncedSessionStart(sessionStart);
    })();
    return () => {
      cancelled = true;
    };
  }, [timer, account, queryClient]);

  useEffect(() => {
    if (
      !timer.running ||
      timer.phaseEndsAt === null ||
      (timer.phase !== "focus" && timer.phase !== "break")
    ) {
      return undefined;
    }
    const notifyPhase = timer.phase;
    let cancelled = false;
    let identifier: string | null = null;
    const seconds = Math.max(1, Math.round((timer.phaseEndsAt - Date.now()) / 1000));
    void schedulePhaseEndNotification(notifyPhase, seconds).then((scheduled) => {
      if (cancelled) {
        void cancelScheduledNotification(scheduled);
      } else {
        identifier = scheduled;
      }
    });
    return () => {
      cancelled = true;
      void cancelScheduledNotification(identifier);
    };
  }, [timer.running, timer.phase, timer.phaseEndsAt]);

  const begin = async () => {
    await ensureNotificationPermission();
    setTimer(startFocus(Date.now()));
  };

  const confirmEnd = () => {
    Alert.alert(copy.focus.endTitle, copy.focus.endBody, [
      { text: copy.common.cancel, style: "cancel" },
      {
        text: copy.focus.endConfirm,
        style: "destructive",
        onPress: () => setTimer(endFocus())
      }
    ]);
  };

  if (!account) {
    return <LoadingScreen />;
  }

  let phaseLabel: string = copy.focus.ready;
  let phaseTone: BadgeTone = "neutral";
  let phaseIcon: keyof typeof Ionicons.glyphMap = "leaf-outline";
  let message: string = copy.focus.idleBody;
  let companionPose: CompanionPose = "idle";

  if (timer.phase === "focus" || timer.phase === "break") {
    if (!timer.running) {
      phaseLabel = copy.focus.paused;
      phaseTone = "amber";
      phaseIcon = "pause-outline";
      message = copy.focus.pausedMessage;
      companionPose = "idle";
    } else if (timer.phase === "break") {
      phaseLabel = copy.focus.onBreak;
      phaseTone = "slate";
      phaseIcon = "cafe-outline";
      message = copy.focus.breakMessage;
      companionPose = "rest";
    } else {
      phaseLabel = copy.focus.focusing;
      phaseTone = "moss";
      phaseIcon = "leaf-outline";
      message = copy.focus.focusMessage;
      companionPose = "rest";
    }
  } else if (timer.phase === "complete") {
    phaseLabel = copy.focus.complete;
    phaseTone = "moss";
    phaseIcon = "checkmark-circle-outline";
    message = copy.focus.completeMessage;
    companionPose = "cheer";
  }

  const isRunningPhase = (timer.phase === "focus" || timer.phase === "break") && timer.running;
  const isPausedPhase = (timer.phase === "focus" || timer.phase === "break") && !timer.running;
  const showPending = pendingCount > 0;
  const completionResolved =
    timer.sessionStartedAt !== null && syncedSessionStart === timer.sessionStartedAt;

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.focus.eyebrow}
        </AppText>
        <AppText variant="title">{copy.focus.title}</AppText>
        <AppText variant="body" color={colors.inkSoft}>
          {copy.focus.subtitle}
        </AppText>
      </View>

      <View style={styles.timerArea}>
        <TimerDial timer={timer} label={phaseLabel} />
        <Badge label={phaseLabel} tone={phaseTone} icon={phaseIcon} />
        <Surface style={styles.messageCard}>
          <PebbleCompanion pose={companionPose} size={78} decorative />
          <AppText variant="bodySmall" color={colors.inkSoft} style={styles.grow}>
            {message}
          </AppText>
        </Surface>
      </View>

      <View style={styles.controls}>
        {timer.phase === "idle" ? (
          <Button
            label={copy.focus.start}
            icon="play"
            onPress={() => {
              void begin();
            }}
          />
        ) : null}

        {isRunningPhase ? (
          <>
            <Button
              label={copy.focus.pause}
              icon="pause"
              variant="secondary"
              onPress={() => setTimer((current) => pauseFocus(current, Date.now()))}
            />
            <Button label={copy.focus.end} variant="quiet" onPress={confirmEnd} />
          </>
        ) : null}

        {isPausedPhase ? (
          <>
            <Button
              label={copy.focus.resume}
              icon="play"
              onPress={() => setTimer((current) => resumeFocus(current, Date.now()))}
            />
            <Button label={copy.focus.end} variant="quiet" onPress={confirmEnd} />
          </>
        ) : null}

        {timer.phase === "complete" ? (
          <Button
            label={copy.focus.startAnother}
            icon="refresh-outline"
            onPress={() => {
              void begin();
            }}
          />
        ) : null}
      </View>

      {timer.phase === "complete" ? (
        <View style={styles.statusNote}>
          {!completionResolved ? (
            <>
              <ActivityIndicator size="small" color={colors.moss} />
              <AppText variant="caption" color={colors.inkSoft} style={styles.grow}>
                {copy.common.loading}
              </AppText>
            </>
          ) : showPending ? (
            <>
              <Ionicons name="cloud-offline-outline" size={17} color={colors.clayDeep} />
              <AppText variant="caption" color={colors.clayDeep} style={styles.grow}>
                {copy.focus.savedPending}
              </AppText>
            </>
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={17} color={colors.moss} />
              <AppText variant="caption" color={colors.mossDeep} style={styles.grow}>
                {copy.focus.addedToHistory}
              </AppText>
            </>
          )}
        </View>
      ) : showPending ? (
        <View style={styles.statusNote}>
          <Ionicons name="cloud-offline-outline" size={17} color={colors.clayDeep} />
          <AppText variant="caption" color={colors.clayDeep} style={styles.grow}>
            {copy.focus.savedPending}
          </AppText>
        </View>
      ) : null}

      <View style={styles.notes}>
        <FormNote icon="notifications-outline" text={copy.focus.permissionNote} />
        <AppText variant="caption" color={colors.inkFaint} align="center">
          {copy.focus.keptOnDevice}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grow: {
    flex: 1
  },
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl
  },
  header: {
    gap: spacing.sm,
    paddingTop: spacing.sm
  },
  timerArea: {
    alignItems: "center",
    gap: spacing.lg,
    paddingVertical: spacing.sm
  },
  dialWrap: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...softShadow
  },
  dialCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 2
  },
  clock: {
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -1.4
  },
  messageCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    alignSelf: "stretch",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg
  },
  controls: {
    gap: spacing.sm
  },
  statusNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md
  },
  notes: {
    gap: spacing.sm
  }
});
