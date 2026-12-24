import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { invalidateLearningData, queryKeys, useDeck, useDeleteDeck } from "@/hooks";
import { api, ApiError, messageForError } from "@/lib/api";
import { formatLongDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radius, spacing } from "@/theme";
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  Screen,
  SectionHeader,
  StatTile,
  StatusBadge,
  TopBar
} from "@/components/ui";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PebbleCompanion } from "@/components/PebbleCompanion";
import { Card } from "@/types";

function CardItem({ card }: { card: Card }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={`Card ${card.order_index + 1}: ${card.question}`}
      onPress={() => setExpanded((current) => !current)}
      style={({ pressed }) => [
        styles.card,
        expanded && styles.cardExpanded,
        pressed && styles.pressed
      ]}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardIndex}>
          <AppText variant="label" color={colors.mossDeep}>
            {card.order_index + 1}
          </AppText>
        </View>
        <View style={styles.cardTitle}>
          <AppText variant="label" style={styles.question}>
            {card.question}
          </AppText>
          <View style={styles.badgesRow}>
            <StatusBadge status={card.status} />
            {card.flagged ? (
              <Badge label={copy.deck.flagged} tone="flagged" icon="flag-outline" />
            ) : null}
          </View>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.inkFaint}
        />
      </View>

      {expanded ? (
        <View style={styles.cardBody}>
          <AppText variant="eyebrow" color={colors.inkSoft}>
            {copy.deck.answer}
          </AppText>
          <AppText variant="body">{card.answer}</AppText>
          <View style={styles.excerptBox}>
            <AppText variant="eyebrow" color={colors.mossDeep}>
              {copy.deck.sourceExcerpt}
            </AppText>
            <AppText variant="bodySmall" color={colors.ink}>
              {card.source_excerpt}
            </AppText>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function DeckDetailScreen() {
  const params = useLocalSearchParams<{ id?: string; fresh?: string }>();
  const deckId = typeof params.id === "string" ? params.id : "";
  const fresh = params.fresh === "1";
  const { account } = useAuth();
  const queryClient = useQueryClient();
  const deckQuery = useDeck(account?.id ?? "", deckId);
  const deleteDeck = useDeleteDeck();
  const { data: deck, isLoading, isError, error, refetch } = deckQuery;
  useRefreshOnFocus(refetch);

  const [starting, setStarting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!account || isLoading) {
    return <LoadingScreen />;
  }
  if (deleting) {
    return <LoadingScreen label={copy.deck.deleting} />;
  }

  if (isError || !deck) {
    const missing = error instanceof ApiError && error.code === "deck_not_found";
    return (
      <Screen contentStyle={styles.errorContent}>
        <TopBar title="" />
        {missing ? (
          <EmptyState
            icon="albums-outline"
            title={copy.deck.notFoundTitle}
            body={copy.deck.notFoundBody}
            actionLabel={copy.tabs.decks}
            onAction={() => router.replace("/decks")}
          />
        ) : (
          <ErrorBanner
            message={messageForError(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        )}
      </Screen>
    );
  }

  const counts = deck.status_counts;
  const hasActiveSession = Boolean(deck.active_session_id);
  const hasStarted = counts.new < deck.card_count;
  const ctaLabel = hasActiveSession
    ? copy.deck.resumeRevision
    : hasStarted
      ? copy.deck.reviseAgain
      : copy.deck.startRevision;

  const confirmDelete = () => {
    Alert.alert(copy.deck.deleteTitle, copy.deck.deleteBody, [
      { text: copy.common.cancel, style: "cancel" },
      {
        text: copy.deck.deleteDeck,
        style: "destructive",
        onPress: () => {
          void performDelete();
        }
      }
    ]);
  };

  const performDelete = async () => {
    if (!account) {
      return;
    }
    setActionError(null);
    setDeleting(true);
    try {
      await deleteDeck.mutateAsync(deck.id);
      queryClient.removeQueries({ queryKey: queryKeys(account.id).deck(deck.id) });
      void invalidateLearningData(queryClient, account.id);
      router.replace("/decks");
    } catch (caught) {
      setDeleting(false);
      setActionError(messageForError(caught));
    }
  };

  const startRevision = async () => {
    if (starting) {
      return;
    }
    setActionError(null);
    if (deck.active_session_id) {
      router.replace(`/revision/${deck.active_session_id}`);
      return;
    }
    setStarting(true);
    try {
      const session = await api.createRevisionSession(deck.id);
      void invalidateLearningData(queryClient, account.id, deck.id);
      router.replace(`/revision/${session.id}`);
    } catch (caught) {
      setActionError(messageForError(caught));
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          {actionError ? <ErrorBanner message={actionError} /> : null}
          <Button
            label={ctaLabel}
            icon="play"
            loading={starting}
            disabled={starting}
            onPress={() => {
              void startRevision();
            }}
          />
        </View>
      }
    >
      <TopBar
        title=""
        right={
          <IconButton
            icon="trash-outline"
            accessibilityLabel={copy.deck.deleteDeck}
            onPress={confirmDelete}
            color={colors.inkSoft}
            backgroundColor={colors.surface}
            disabled={starting}
          />
        }
      />

      {fresh ? (
        <View style={styles.readyPanel}>
          <PebbleCompanion pose="cheer" size={124} />
          <View style={styles.grow}>
            <AppText variant="heading">{copy.deck.readyTitle}</AppText>
            <AppText variant="bodySmall" color={colors.inkSoft}>
              {copy.deck.readyBody(deck.card_count)}
            </AppText>
          </View>
        </View>
      ) : null}

      <View style={styles.heading}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.deck.eyebrow}
        </AppText>
        <AppText variant="title">{deck.title}</AppText>
        <View style={styles.metaRow}>
          <Badge
            label={copy.decks.cardCount(deck.card_count)}
            tone="neutral"
            icon="layers-outline"
          />
          {deck.flagged_count > 0 ? (
            <Badge
              label={copy.decks.flaggedCount(deck.flagged_count)}
              tone="flagged"
              icon="flag-outline"
            />
          ) : null}
          <AppText variant="caption" color={colors.inkFaint}>
            {formatLongDate(deck.created_at)}
          </AppText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatTile value={counts.new} label={copy.status.new} />
        <StatTile value={counts.known} label={copy.status.known} tone="moss" />
        <StatTile value={counts.needs_revision} label={copy.status.needs_revision} />
      </View>

      <View style={styles.section}>
        <SectionHeader title={copy.deck.cards} />
        <AppText variant="caption" color={colors.inkSoft}>
          {copy.deck.cardsHint}
        </AppText>
        <View style={styles.cards}>
          {deck.cards.map((card) => (
            <CardItem key={card.id} card={card} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grow: {
    flex: 1
  },
  content: {
    gap: spacing.xl
  },
  errorContent: {
    flex: 1,
    gap: spacing.xl
  },
  footer: {
    gap: spacing.sm
  },
  readyPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.mossSoft,
    borderRadius: radius.xl,
    padding: spacing.lg,
    overflow: "hidden"
  },
  heading: {
    gap: spacing.sm
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  section: {
    gap: spacing.sm
  },
  cards: {
    gap: spacing.md,
    paddingBottom: spacing.sm
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md
  },
  cardExpanded: {
    borderColor: colors.moss + "55"
  },
  pressed: {
    opacity: 0.85
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  cardIndex: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  cardTitle: {
    flex: 1,
    gap: spacing.sm
  },
  question: {
    fontSize: 15,
    lineHeight: 22
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs + 2
  },
  cardBody: {
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: spacing.md
  },
  excerptBox: {
    gap: spacing.xs + 2,
    backgroundColor: colors.mossSoft,
    borderRadius: radius.md,
    padding: spacing.md
  }
});
