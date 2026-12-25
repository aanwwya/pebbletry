import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { useListen } from "@/listen";
import { currentListenCard } from "@/lib/listen";
import { colors, radius, spacing } from "@/theme";
import { AppText, IconButton, IconName } from "@/components/ui";

function statusLabel(status: string): string {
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

export function ListenMiniPlayer() {
  const router = useRouter();
  const { state, playAll, playCard, pause, resume, stop, retry } = useListen();
  const deck = state.deck;

  if (!deck || state.status === "idle") {
    return null;
  }

  const card = currentListenCard(state);

  let primaryIcon: IconName = "refresh";
  let primaryLabel = copy.listen.playAgain;
  let primaryAction = () => {
    if (state.autoAdvance) {
      playAll(deck);
    } else {
      playCard(deck, state.cardIndex);
    }
  };

  if (state.status === "playing") {
    primaryIcon = "pause";
    primaryLabel = copy.listen.pause;
    primaryAction = pause;
  } else if (state.status === "paused") {
    primaryIcon = "play";
    primaryLabel = copy.listen.resume;
    primaryAction = resume;
  } else if (state.status === "error") {
    primaryIcon = "refresh";
    primaryLabel = copy.listen.tryAgain;
    primaryAction = state.error === "failed" ? retry : () => playAll(deck);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.decks.open}
        onPress={() => router.push(`/decks/${deck.id}`)}
        style={({ pressed }) => [styles.info, pressed && styles.pressed]}
      >
        <View style={styles.iconWrap}>
          <Ionicons name="headset-outline" size={18} color={colors.mossDeep} />
        </View>
        <View style={styles.grow}>
          <AppText variant="eyebrow" color={colors.moss}>
            {copy.listen.miniStatus(statusLabel(state.status))}
          </AppText>
          <AppText variant="label" numberOfLines={1}>
            {deck.title}
          </AppText>
          {card ? (
            <AppText variant="caption" color={colors.inkSoft} numberOfLines={1}>
              {copy.listen.cardOf(state.cardIndex + 1, deck.cards.length)} - {card.question}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <IconButton
        icon={primaryIcon}
        accessibilityLabel={primaryLabel}
        onPress={primaryAction}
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
  );
}

const styles = StyleSheet.create({
  grow: {
    flex: 1
  },
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm
  },
  info: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  pressed: {
    opacity: 0.8
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  }
});
