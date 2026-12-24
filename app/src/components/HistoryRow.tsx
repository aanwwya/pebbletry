import React from "react";
import { StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { formatMinutes, formatTime } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";
import { HistoryEntry } from "@/types";
import { AppText, Badge, IconName } from "@/components/ui";

export function HistoryRow({ entry }: { entry: HistoryEntry }) {
  if (entry.kind === "revision") {
    const item = entry.item;
    return (
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: colors.mossSoft }]}>
          <Ionicons name="layers-outline" size={18} color={colors.mossDeep} />
        </View>
        <View style={styles.body}>
          <AppText variant="bodySmall" style={styles.question} numberOfLines={2}>
            {item.question}
          </AppText>
          <AppText variant="caption" color={colors.inkSoft} numberOfLines={1}>
            {copy.history.revisionSubtitle(item.deck_title)}
          </AppText>
        </View>
        <View style={styles.trailing}>
          <Badge
            label={copy.history.revisionEntry(item.rating)}
            tone={item.rating === "known" ? "known" : "needs_revision"}
          />
          <AppText variant="caption" color={colors.inkFaint}>
            {formatTime(item.occurred_at)}
          </AppText>
        </View>
      </View>
    );
  }

  const item = entry.item;
  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: colors.slateSoft }]}>
        <Ionicons name="timer-outline" size={18} color={colors.slate} />
      </View>
      <View style={styles.body}>
        <AppText variant="bodySmall" style={styles.question}>
          {copy.history.pomodoroTitle}
        </AppText>
        <AppText variant="caption" color={colors.inkSoft}>
          {copy.history.pomodoroSubtitle}
        </AppText>
      </View>
      <View style={styles.trailing}>
        <AppText variant="label" color={colors.slate}>
          {formatMinutes(item.focus_seconds + item.break_seconds)}
        </AppText>
        <AppText variant="caption" color={colors.inkFaint}>
          {formatTime(item.completed_at)}
        </AppText>
      </View>
    </View>
  );
}

export function HistoryIcon({ name, tone = "moss" }: { name: IconName; tone?: "moss" | "slate" }) {
  return (
    <View
      style={[
        styles.iconWrap,
        { backgroundColor: tone === "moss" ? colors.mossSoft : colors.slateSoft }
      ]}
    >
      <Ionicons name={name} size={18} color={tone === "moss" ? colors.mossDeep : colors.slate} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center"
  },
  body: {
    flex: 1,
    gap: 2
  },
  question: {
    fontFamily: "DMSans_500Medium"
  },
  trailing: {
    alignItems: "flex-end",
    gap: 4
  }
});
