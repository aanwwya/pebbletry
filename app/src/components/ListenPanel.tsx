import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { useListen } from "@/listen";
import {
  LISTEN_SPEEDS,
  ListenError,
  ListenSpeed,
  ListenStatus,
  canListenNext,
  canListenPrevious,
  currentListenCard
} from "@/lib/listen";
import { colors, fonts, radius, spacing } from "@/theme";
import {
  AppText,
  Button,
  ErrorBanner,
  IconButton,
  IconName,
  Surface
} from "@/components/ui";
import { DeckDetail } from "@/types";

function messageForListenError(error: ListenError | null): string {
  if (error === "empty") {
    return copy.listen.empty;
  }
  if (error === "unavailable") {
    return copy.listen.unavailable;
  }
  return copy.listen.failed;
}

function statusLabel(status: ListenStatus): string {
  if (status === "playing") {
    return copy.listen.playing;
  }
  if (status === "paused") {
    return copy.listen.paused;
  }
  if (status === "ended") {
    return copy.listen.finished;
  }
  return copy.listen.stopped;
}

function SpeedSelector({
  value,
  onChange
}: {
  value: ListenSpeed;
  onChange: (speed: ListenSpeed) => void;
}) {
  return (
    <View style={styles.speedRow}>
      <AppText variant="caption" color={colors.inkSoft}>
        {copy.listen.speed}
      </AppText>
      <View style={styles.speedOptions}>
        {LISTEN_SPEEDS.map((speed) => {
          const label = copy.listen.speedLabel(speed);
          const selected = value === speed;
          return (
            <Pressable
              key={speed}
              accessibilityRole="button"
              accessibilityLabel={copy.listen.speedAccessibility(label)}
              accessibilityState={{ selected }}
              hitSlop={3}
              onPress={() => onChange(speed)}
              style={({ pressed }) => [
                styles.speedPill,
                selected && styles.speedPillSelected,
                pressed && styles.pressed
              ]}
            >
              <AppText
                variant="caption"
                color={selected ? colors.white : colors.inkSoft}
                style={styles.speedPillText}
              >
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ListenPanel({ deck }: { deck: DeckDetail }) {
  const {
    state,
    playAll,
    playCard,
    pause,
    resume,
    stop,
    next,
    previous,
    setSpeed,
    retry
  } = useListen();

  const cardCount = deck.cards.length;
  const sessionDeck =
    state.deck?.id === deck.id && state.status !== "idle" ? state.deck : null;
  const controlSession =
    sessionDeck !== null &&
    (state.status !== "error" || state.error === "failed");
  const inputError =
    sessionDeck !== null && state.status === "error" && state.error !== "failed"
      ? messageForListenError(state.error)
      : null;
  const otherDeck =
    state.deck &&
    state.deck.id !== deck.id &&
    (state.status === "playing" || state.status === "paused")
      ? state.deck
      : null;
  const currentCard = controlSession ? currentListenCard(state) : null;

  let primaryLabel = copy.listen.playDeck;
  let primaryIcon: IconName = "play";
  let primaryAction = () => playAll(deck);

  if (controlSession) {
    if (state.status === "playing") {
      primaryLabel = copy.listen.pause;
      primaryIcon = "pause";
      primaryAction = pause;
    } else if (state.status === "paused") {
      primaryLabel = copy.listen.resume;
      primaryIcon = "play";
      primaryAction = resume;
    } else if (state.status === "error") {
      primaryLabel = copy.listen.tryAgain;
      primaryIcon = "refresh";
      primaryAction = retry;
    } else if (state.status === "ended") {
      primaryLabel = copy.listen.playAgain;
      primaryIcon = "refresh";
      primaryAction = state.autoAdvance
        ? () => playAll(deck)
        : () => playCard(deck, state.cardIndex);
    }
  }

  return (
    <Surface style={styles.panel} tone="surface">
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="headset-outline" size={20} color={colors.mossDeep} />
        </View>
        <View style={styles.grow}>
          <AppText variant="eyebrow" color={colors.moss}>
            {copy.listen.eyebrow}
          </AppText>
          <AppText variant="subheading">{copy.listen.title}</AppText>
        </View>
        {controlSession ? (
          <IconButton
            icon="stop-circle-outline"
            accessibilityLabel={copy.listen.stop}
            onPress={stop}
            backgroundColor={colors.surfaceMuted}
            color={colors.inkSoft}
          />
        ) : null}
      </View>

      {controlSession ? (
        <>
          <View style={styles.nowPanel}>
            <View style={styles.nowHeader}>
              <AppText variant="eyebrow" color={colors.mossDeep}>
                {statusLabel(state.status)}
              </AppText>
              <AppText variant="caption" color={colors.inkSoft}>
                {copy.listen.cardOf(state.cardIndex + 1, cardCount)}
              </AppText>
            </View>
            {currentCard ? (
              <AppText variant="label" numberOfLines={3}>
                {currentCard.question}
              </AppText>
            ) : null}
          </View>

          {state.status === "error" ? (
            <ErrorBanner
              message={state.error ? messageForListenError(state.error) : copy.listen.failed}
            />
          ) : null}

          <View style={styles.controls}>
            <IconButton
              icon="play-skip-back"
              accessibilityLabel={copy.listen.previous}
              onPress={previous}
              disabled={!canListenPrevious(state)}
              backgroundColor={colors.surfaceMuted}
              color={colors.ink}
            />
            <Button
              label={primaryLabel}
              icon={primaryIcon}
              onPress={primaryAction}
              fullWidth={false}
              style={styles.mainControl}
            />
            <IconButton
              icon="play-skip-forward"
              accessibilityLabel={copy.listen.next}
              onPress={next}
              disabled={!canListenNext(state)}
              backgroundColor={colors.surfaceMuted}
              color={colors.ink}
            />
          </View>

          {state.status === "paused" ? (
            <AppText variant="caption" color={colors.inkSoft}>
              {copy.listen.pausedNote}
            </AppText>
          ) : null}

          <SpeedSelector value={state.speed} onChange={setSpeed} />
          <AppText variant="caption" color={colors.inkFaint}>
            {copy.listen.note}
          </AppText>
        </>
      ) : (
        <>
          {otherDeck ? (
            <View style={styles.otherBar}>
              <View style={styles.grow}>
                <AppText variant="eyebrow" color={colors.moss}>
                  {copy.listen.eyebrow}
                </AppText>
                <AppText variant="label" numberOfLines={1}>
                  {copy.listen.otherDeck(otherDeck.title)}
                </AppText>
              </View>
              <IconButton
                icon={state.status === "playing" ? "pause" : "play"}
                accessibilityLabel={
                  state.status === "playing" ? copy.listen.pause : copy.listen.resume
                }
                onPress={state.status === "playing" ? pause : resume}
                backgroundColor={colors.moss}
                color={colors.white}
              />
              <IconButton
                icon="stop-circle-outline"
                accessibilityLabel={copy.listen.stop}
                onPress={stop}
                backgroundColor={colors.surfaceMuted}
                color={colors.inkSoft}
              />
            </View>
          ) : null}

          <AppText variant="bodySmall" color={colors.inkSoft}>
            {copy.listen.body}
          </AppText>
          {inputError ? <ErrorBanner message={inputError} /> : null}
          <Button
            label={copy.listen.playDeck}
            icon="play"
            onPress={() => playAll(deck)}
            disabled={cardCount === 0}
          />
          <SpeedSelector value={state.speed} onChange={setSpeed} />
          <AppText variant="caption" color={colors.inkFaint}>
            {cardCount === 0 ? copy.listen.empty : copy.listen.note}
          </AppText>
        </>
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  grow: {
    flex: 1
  },
  pressed: {
    opacity: 0.8
  },
  panel: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  nowPanel: {
    backgroundColor: colors.mossSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs
  },
  nowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  mainControl: {
    flex: 1,
    alignSelf: "center"
  },
  otherBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.sm,
    paddingLeft: spacing.md
  },
  speedRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  speedOptions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs + 2
  },
  speedPill: {
    minWidth: 48,
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center"
  },
  speedPillSelected: {
    backgroundColor: colors.moss,
    borderColor: colors.moss
  },
  speedPillText: {
    fontFamily: fonts.bodySemiBold
  }
});
