import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { formatShortDate } from "@/lib/format";
import { colors, radius, softShadow, spacing } from "@/theme";
import { DeckSummary } from "@/types";
import { AppText, Badge } from "@/components/ui";

export function DeckCard({
  deck,
  onPress
}: {
  deck: DeckSummary;
  onPress: () => void;
}) {
  const counts = deck.status_counts;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${deck.title}, ${copy.decks.cardCount(deck.card_count)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <AppText variant="subheading" numberOfLines={2}>
            {deck.title}
          </AppText>
          <AppText variant="caption" color={colors.inkSoft}>
            {copy.decks.cardCount(deck.card_count)} · {copy.decks.created} {formatShortDate(deck.created_at)}
          </AppText>
        </View>
        <View style={styles.chevron}>
          <Ionicons name="chevron-forward" size={18} color={colors.moss} />
        </View>
      </View>

      <View style={styles.badges}>
        {counts.new > 0 ? <Badge label={`${counts.new} ${copy.status.new}`} tone="new" /> : null}
        {counts.known > 0 ? (
          <Badge label={`${counts.known} ${copy.status.known}`} tone="known" />
        ) : null}
        {counts.needs_revision > 0 ? (
          <Badge
            label={`${counts.needs_revision} ${copy.status.needs_revision}`}
            tone="needs_revision"
          />
        ) : null}
        {deck.flagged_count > 0 ? (
          <Badge
            label={`${deck.flagged_count} ${copy.status.flagged}`}
            tone="flagged"
            icon="flag-outline"
          />
        ) : null}
        {deck.active_session_id ? (
          <Badge label="Session open" tone="moss" icon="play-circle-outline" />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.995 }]
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  titleBlock: {
    flex: 1,
    gap: 4
  },
  chevron: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2
  }
});
