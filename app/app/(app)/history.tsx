import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { useHistory } from "@/hooks";
import { messageForError } from "@/lib/api";
import { buildHistoryEntries, groupHistoryByDay } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radius, spacing } from "@/theme";
import { AppText, EmptyState, ErrorBanner, Screen, TopBar } from "@/components/ui";
import { HistoryRow } from "@/components/HistoryRow";
import { LoadingScreen } from "@/components/LoadingScreen";

type HistoryFilter = "all" | "revision" | "pomodoro";

const filters: { key: HistoryFilter; label: string }[] = [
  { key: "all", label: copy.history.filterAll },
  { key: "revision", label: copy.history.filterRevision },
  { key: "pomodoro", label: copy.history.filterFocus }
];

export default function HistoryScreen() {
  const { account } = useAuth();
  const router = useRouter();
  const accountId = account?.id ?? "";
  const historyQuery = useHistory(accountId);
  const { data, isLoading, isError, error, refetch } = historyQuery;
  useRefreshOnFocus(refetch);
  const [filter, setFilter] = useState<HistoryFilter>("all");

  if (!account || isLoading) {
    return <LoadingScreen />;
  }

  const back = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const allEntries = data ? buildHistoryEntries(data) : [];
  const entries = allEntries.filter(
    (entry) => filter === "all" || entry.kind === filter
  );
  const sections = groupHistoryByDay(entries);

  return (
    <Screen contentStyle={styles.content}>
      <TopBar title="" onBack={back} />

      <View style={styles.heading}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.history.eyebrow}
        </AppText>
        <AppText variant="title">{copy.history.title}</AppText>
        <AppText variant="body" color={colors.inkSoft}>
          {copy.history.subtitle}
        </AppText>
      </View>

      {isError && !data ? (
        <ErrorBanner
          message={messageForError(error, copy.history.error)}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : null}

      {allEntries.length > 0 ? (
        <View style={styles.filters} accessibilityRole="tablist">
          {filters.map((item) => {
            const selected = filter === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setFilter(item.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  selected && styles.filterChipSelected,
                  pressed && styles.pressed
                ]}
              >
                <AppText
                  variant="label"
                  color={selected ? colors.white : colors.inkSoft}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {data && entries.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title={copy.history.emptyTitle}
          body={copy.history.emptyBody}
        />
      ) : null}

      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <AppText variant="eyebrow" color={colors.inkSoft}>
            {section.label.toUpperCase()}
          </AppText>
          <View style={styles.rows}>
            {section.entries.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl
  },
  heading: {
    gap: spacing.sm
  },
  filters: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line
  },
  filterChipSelected: {
    backgroundColor: colors.moss,
    borderColor: colors.moss
  },
  pressed: {
    opacity: 0.8
  },
  section: {
    gap: spacing.sm
  },
  rows: {
    gap: spacing.md
  }
});
