import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { useHome } from "@/hooks";
import { messageForError } from "@/lib/api";
import {
  buildHistoryEntries,
  countThisWeek,
  formatLongDate,
  greetingFor,
  initialsForEmail
} from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing } from "@/theme";
import { AppText, Button, ErrorBanner, SectionHeader, StatTile, Surface, Screen } from "@/components/ui";
import { BrandMark } from "@/components/AuthHeader";
import { DeckCard } from "@/components/DeckCard";
import { HistoryRow } from "@/components/HistoryRow";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PebbleCompanion } from "@/components/PebbleCompanion";

export default function HomeScreen() {
  const { account } = useAuth();
  const router = useRouter();
  const accountId = account?.id ?? "";
  const homeQuery = useHome(accountId);
  const { data, isLoading, isError, error, refetch } = homeQuery;
  useRefreshOnFocus(refetch);

  if (!account) {
    return <LoadingScreen />;
  }
  if (isLoading || (!data && !isError)) {
    return <LoadingScreen />;
  }
  if (isError || !data) {
    return (
      <Screen scroll={false} contentStyle={styles.errorWrap}>
        <PebbleCompanion pose="rest" size={132} />
        <ErrorBanner
          message={messageForError(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      </Screen>
    );
  }

  const { decks, history } = data;
  const hasDecks = decks.length > 0;
  const activeDeck = decks.find((deck) => deck.active_session_id);
  const week = countThisWeek(history);
  const historyEntries = buildHistoryEntries(history).slice(0, 3);
  const greeting = copy.home[greetingFor(new Date())];
  const initials = initialsForEmail(account.email);

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.brandRow}>
          <BrandMark size={32} />
          <AppText variant="subheading">Pebble</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your Account"
          onPress={() => router.push("/you")}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
        >
          <AppText variant="label" color={colors.mossDeep}>
            {initials}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.greeting}>
        <AppText variant="eyebrow" color={colors.moss}>
          {formatLongDate(new Date().toISOString()).toUpperCase()}
        </AppText>
        <AppText variant="title">{greeting}</AppText>
      </View>

      <Surface elevated style={styles.hero}>
        <View style={styles.heroArt}>
          <View style={styles.heroOrb} />
          <PebbleCompanion pose={activeDeck ? "cheer" : "idle"} size={148} />
        </View>
        <View style={styles.heroCopy}>
          <AppText variant="heading">
            {hasDecks ? copy.home.heroReturnTitle : copy.home.heroFirstTitle}
          </AppText>
          <AppText variant="bodySmall" color={colors.inkSoft}>
            {hasDecks ? copy.home.heroReturnBody : copy.home.heroFirstBody}
          </AppText>
        </View>
        <View style={styles.heroActions}>
          {activeDeck?.active_session_id ? (
            <Button
              label={copy.home.continueRevision}
              icon="play"
              onPress={() => router.push(`/revision/${activeDeck.active_session_id}`)}
            />
          ) : null}
          <Button
            label={copy.home.addMaterial}
            icon="add"
            variant={activeDeck?.active_session_id ? "secondary" : "primary"}
            onPress={() => router.push("/new-deck")}
          />
          {hasDecks && !activeDeck ? (
            <Button
              label={copy.home.openDecks}
              variant="secondary"
              icon="albums-outline"
              onPress={() => router.push("/decks")}
            />
          ) : null}
        </View>
      </Surface>

      <View style={styles.section}>
        <AppText variant="eyebrow" color={colors.inkSoft}>
          {copy.home.yourWeek}
        </AppText>
        <View style={styles.statsRow}>
          <StatTile value={week.ratings} label={copy.home.cardsRevised} />
          <StatTile value={week.pomodoros} label={copy.home.pomodoros} />
          <StatTile value={decks.length} label={copy.home.decksBuilt} />
        </View>
      </View>

      {hasDecks ? (
        <View style={styles.section}>
          <SectionHeader
            title={copy.home.recentDecks}
            actionLabel={copy.common.seeAll}
            onAction={() => router.push("/decks")}
          />
          <View style={styles.list}>
            {decks.slice(0, 2).map((deck) => (
              <DeckCard
                key={deck.id}
                deck={deck}
                onPress={() => router.push(`/decks/${deck.id}`)}
              />
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          <SectionHeader title={copy.home.howTitle} />
          <Surface style={styles.steps}>
            {copy.home.howSteps.map((step, index) => (
              <View key={step.title} style={styles.stepRow}>
                <View style={styles.stepNumber}>
                  <AppText variant="label" color={colors.mossDeep}>
                    {index + 1}
                  </AppText>
                </View>
                <View style={styles.stepText}>
                  <AppText variant="label">{step.title}</AppText>
                  <AppText variant="caption" color={colors.inkSoft}>
                    {step.body}
                  </AppText>
                </View>
              </View>
            ))}
          </Surface>
        </View>
      )}

      <View style={styles.section}>
        <SectionHeader
          title={copy.home.recentHistory}
          actionLabel={historyEntries.length > 0 ? copy.common.seeAll : undefined}
          onAction={historyEntries.length > 0 ? () => router.push("/history") : undefined}
        />
        {historyEntries.length === 0 ? (
          <Surface tone="muted" style={styles.emptyHistory}>
            <Ionicons name="leaf-outline" size={20} color={colors.inkSoft} />
            <AppText variant="bodySmall" color={colors.inkSoft} style={styles.flex}>
              {copy.home.noHistory}
            </AppText>
          </Surface>
        ) : (
          <View style={styles.list}>
            {historyEntries.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl
  },
  flex: {
    flex: 1
  },
  errorWrap: {
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.xl,
    flex: 1
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: spacing.sm
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.mossSoft,
    borderWidth: 1,
    borderColor: colors.moss + "33",
    alignItems: "center",
    justifyContent: "center"
  },
  pressed: {
    opacity: 0.78
  },
  greeting: {
    gap: 2
  },
  hero: {
    padding: spacing.xl,
    gap: spacing.lg,
    overflow: "hidden"
  },
  heroArt: {
    alignItems: "center",
    justifyContent: "flex-end",
    paddingTop: spacing.sm,
    height: 154
  },
  heroOrb: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.mossSoft,
    bottom: -66
  },
  heroCopy: {
    gap: spacing.xs + 2
  },
  heroActions: {
    gap: spacing.sm
  },
  section: {
    gap: spacing.sm
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  list: {
    gap: spacing.md
  },
  steps: {
    gap: spacing.lg
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  stepText: {
    flex: 1,
    gap: 2
  },
  emptyHistory: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  }
});
