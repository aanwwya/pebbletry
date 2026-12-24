import React from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { useDecks } from "@/hooks";
import { messageForError } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing } from "@/theme";
import { AppText, Button, EmptyState, ErrorBanner, Screen } from "@/components/ui";
import { DeckCard } from "@/components/DeckCard";
import { LoadingScreen } from "@/components/LoadingScreen";

export default function DecksScreen() {
  const { account } = useAuth();
  const router = useRouter();
  const accountId = account?.id ?? "";
  const decksQuery = useDecks(accountId);
  const { data, isLoading, isError, error, refetch } = decksQuery;
  useRefreshOnFocus(refetch);

  if (!account) {
    return <LoadingScreen />;
  }
  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="title">{copy.decks.title}</AppText>
          <AppText variant="body" color={colors.inkSoft}>
            {copy.decks.subtitle}
          </AppText>
        </View>
        <Button
          label={copy.decks.newDeck}
          icon="add"
          size="sm"
          fullWidth={false}
          onPress={() => router.push("/new-deck")}
        />
      </View>

      {isError && !data ? (
        <ErrorBanner
          message={messageForError(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : null}

      {data && data.length === 0 ? (
        <EmptyState
          icon="albums-outline"
          title={copy.decks.emptyTitle}
          body={copy.decks.emptyBody}
          actionLabel={copy.decks.emptyAction}
          onAction={() => router.push("/new-deck")}
        />
      ) : null}

      {data && data.length > 0 ? (
        <View style={styles.list}>
          {data.map((deck) => (
            <DeckCard
              key={deck.id}
              deck={deck}
              onPress={() => router.push(`/decks/${deck.id}`)}
            />
          ))}
        </View>
      ) : null}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingTop: spacing.sm
  },
  list: {
    gap: spacing.md,
    paddingBottom: spacing.lg
  }
});
