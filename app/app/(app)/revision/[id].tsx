import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  View
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { invalidateLearningData } from "@/hooks";
import { api, ApiError, errorCode, messageForError } from "@/lib/api";
import { formatCompactTime } from "@/lib/format";
import { makeId } from "@/lib/ids";
import { colors, radius, spacing } from "@/theme";
import {
  AppText,
  Badge,
  Button,
  Divider,
  ErrorBanner,
  Screen,
  StatTile,
  StepDots,
  Surface,
  TopBar
} from "@/components/ui";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PebbleCompanion } from "@/components/PebbleCompanion";
import { FlagReason, Rating, RevisionSession } from "@/types";

export default function RevisionScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = params.id;
  const sessionId = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const { account } = useAuth();
  const queryClient = useQueryClient();

  const [session, setSession] = useState<RevisionSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadErrorCode, setLoadErrorCode] = useState<string | null>(null);
  const [answerShown, setAnswerShown] = useState(false);
  const [pendingRating, setPendingRating] = useState<Rating | null>(null);
  const [ratedError, setRatedError] = useState<string | null>(null);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagNotice, setFlagNotice] = useState<string | null>(null);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [flagChoice, setFlagChoice] = useState<FlagReason | null>(null);
  const [startingAgain, setStartingAgain] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const pendingEventRef = useRef<{ cardId: string; id: string } | null>(null);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLoadErrorCode(null);
    setAnswerShown(false);
    setRatedError(null);
    setFlagNotice(null);
    setFlagError(null);
    setFlagOpen(false);
    setPendingRating(null);
    try {
      const data = await api.getRevisionSession(sessionId);
      setSession(data);
    } catch (caught) {
      setSession(null);
      setLoadError(messageForError(caught));
      setLoadErrorCode(errorCode(caught));
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  const retryLoad = () => {
    setLoading(true);
    setLoadError(null);
    setLoadErrorCode(null);
    setAnswerShown(false);
    setRatedError(null);
    setFlagNotice(null);
    setFlagError(null);
    setFlagOpen(false);
    setPendingRating(null);
    setReloadNonce((current) => current + 1);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getRevisionSession(sessionId);
        if (cancelled) {
          return;
        }
        setSession(data);
        setLoadError(null);
        setLoadErrorCode(null);
      } catch (caught) {
        if (cancelled) {
          return;
        }
        setSession(null);
        setLoadError(messageForError(caught));
        setLoadErrorCode(errorCode(caught));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId, reloadNonce]);

  const confidenceTap = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  };

  const leaveSession = () => {
    if (!account || !session) {
      return;
    }
    void invalidateLearningData(queryClient, account.id, session.deck_id);
    router.replace(`/decks/${session.deck_id}`);
  };

  const confirmLeave = () => {
    if (!session || pendingRating || flagChoice) {
      return;
    }
    if (session.status === "completed") {
      leaveSession();
      return;
    }
    Alert.alert(copy.revision.leaveTitle, copy.revision.leaveBody, [
      { text: copy.revision.stay, style: "cancel" },
      {
        text: copy.revision.leave,
        style: "destructive",
        onPress: leaveSession
      }
    ]);
  };

  const handleRate = async (rating: Rating) => {
    if (!account || !session?.current_card || pendingRating) {
      return;
    }
    const card = session.current_card;
    if (!pendingEventRef.current || pendingEventRef.current.cardId !== card.id) {
      pendingEventRef.current = { cardId: card.id, id: makeId("rate") };
    }
    const eventId = pendingEventRef.current.id;
    confidenceTap();
    setPendingRating(rating);
    setRatedError(null);
    try {
      const next = await api.rateCard(session.id, card.id, rating, eventId);
      pendingEventRef.current = null;
      setSession(next);
      setAnswerShown(false);
      setFlagNotice(null);
      setFlagOpen(false);
      setFlagError(null);
      if (next.status === "completed") {
        void invalidateLearningData(queryClient, account.id, session.deck_id);
      }
    } catch (caught) {
      const code = errorCode(caught);
      if (code === "session_completed" || code === "unexpected_card") {
        pendingEventRef.current = null;
        await loadSession();
        return;
      }
      if (!(caught instanceof ApiError) || caught.code !== "network") {
        pendingEventRef.current = null;
      }
      setRatedError(messageForError(caught, copy.revision.errorRate));
    } finally {
      setPendingRating(null);
    }
  };

  const submitFlag = async (reason: FlagReason) => {
    if (!session?.current_card || flagChoice) {
      return;
    }
    setFlagChoice(reason);
    setFlagError(null);
    try {
      await api.flagCard(session.current_card.id, reason);
      confidenceTap();
      setSession((current) =>
        current && current.current_card
          ? { ...current, current_card: { ...current.current_card, flagged: true } }
          : current
      );
      setFlagOpen(false);
      setFlagNotice(copy.revision.flagSent);
      if (account) {
        void invalidateLearningData(queryClient, account.id, session.deck_id);
      }
    } catch (caught) {
      setFlagError(messageForError(caught, copy.revision.flagError));
    } finally {
      setFlagChoice(null);
    }
  };

  const startAgain = async () => {
    if (!account || !session || startingAgain) {
      return;
    }
    setStartingAgain(true);
    setSummaryError(null);
    try {
      const nextSession = await api.createRevisionSession(session.deck_id);
      void invalidateLearningData(queryClient, account.id, session.deck_id);
      pendingEventRef.current = null;
      setSession(nextSession);
      setAnswerShown(false);
      setFlagNotice(null);
      router.replace({ pathname: "/revision/[id]", params: { id: nextSession.id } });
    } catch (caught) {
      setSummaryError(messageForError(caught));
    } finally {
      setStartingAgain(false);
    }
  };

  if (loading || (!session && !loadError)) {
    return <LoadingScreen label={copy.revision.loading} />;
  }

  if (!session || loadError) {
    const missing = loadErrorCode === "session_not_found";
    return (
      <Screen contentStyle={styles.errorContent}>
        <TopBar title="" onBack={() => router.replace("/decks")} />
        {missing ? (
          <View style={styles.missingWrap}>
            <PebbleCompanion pose="rest" size={132} />
            <AppText variant="heading" align="center">
              {copy.revision.notFoundTitle}
            </AppText>
            <AppText variant="body" color={colors.inkSoft} align="center">
              {copy.revision.notFoundBody}
            </AppText>
            <Button
              label={copy.tabs.decks}
              onPress={() => router.replace("/decks")}
              style={styles.missingButton}
            />
          </View>
        ) : (
          <ErrorBanner
            message={loadError ?? copy.errors.unknown}
            onRetry={retryLoad}
          />
        )}
      </Screen>
    );
  }

  if (session.status === "completed" && session.summary) {
    const summary = session.summary;
    return (
      <Screen contentStyle={styles.summaryContent}>
        <View style={styles.summaryHero}>
          <View style={styles.summaryOrb} />
          <PebbleCompanion pose="cheer" size={176} />
        </View>
        <View style={styles.summaryHeading}>
          <AppText variant="eyebrow" color={colors.moss} align="center">
            {copy.revision.summaryEyebrow}
          </AppText>
          <AppText variant="display" align="center">
            {copy.revision.summaryTitle}
          </AppText>
        </View>
        <Surface tone="moss" style={styles.companionBubble}>
          <AppText variant="body" color={colors.mossDeep}>
            {summary.companion_message}
          </AppText>
        </Surface>
        <Surface style={styles.summaryCard}>
          <AppText variant="eyebrow" color={colors.inkSoft}>
            {copy.revision.summaryFirstPass}
          </AppText>
          <View style={styles.summaryBadges}>
            <Badge
              label={copy.revision.summaryKnown(summary.first_pass_known)}
              tone="known"
              icon="checkmark-circle-outline"
            />
            <Badge
              label={copy.revision.summaryAgain(summary.first_pass_again)}
              tone="needs_revision"
              icon="refresh-outline"
            />
          </View>
          <Divider />
          <View style={styles.statsRow}>
            <StatTile
              value={summary.cards_needing_revision}
              label={copy.revision.summaryNeedsRevision}
            />
            <StatTile value={summary.total_ratings} label={copy.revision.summaryRatings} />
            <StatTile
              value={formatCompactTime(summary.duration_seconds)}
              label={copy.revision.summaryTime}
            />
          </View>
        </Surface>
        {summaryError ? <ErrorBanner message={summaryError} /> : null}
        <View style={styles.summaryActions}>
          <Button label={copy.revision.backToDeck} onPress={leaveSession} />
          <Button
            label={copy.revision.newSession}
            variant="secondary"
            icon="refresh-outline"
            loading={startingAgain}
            disabled={startingAgain}
            onPress={() => {
              void startAgain();
            }}
          />
        </View>
      </Screen>
    );
  }

  const card = session.current_card;
  if (!card) {
    return (
      <Screen contentStyle={styles.errorContent}>
        <TopBar title={session.deck_title} onBack={confirmLeave} />
        <ErrorBanner
          message={copy.revision.errorRate}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  const currentStep = session.current_step ?? Math.min(session.queue_length, session.answered_count + 1);

  return (
    <Screen contentStyle={styles.content}>
      <TopBar title={session.deck_title} onBack={confirmLeave} />

      <View style={styles.stepArea}>
        <View style={styles.stepHeader}>
          <AppText variant="label">{copy.revision.step(currentStep, session.queue_length)}</AppText>
          <AppText variant="caption" color={colors.inkSoft}>
            {copy.revision.ratedCount(session.answered_count, session.queue_length)}
          </AppText>
        </View>
        <StepDots
          total={session.queue_length}
          current={currentStep}
          answered={session.answered_count}
        />
      </View>

      <Surface elevated style={styles.questionCard}>
        <View style={styles.questionHeader}>
          <AppText variant="eyebrow" color={colors.moss}>
            {copy.revision.question}
          </AppText>
          {card.flagged ? (
            <Badge label={copy.revision.flagged} tone="flagged" icon="flag" />
          ) : null}
        </View>
        <AppText variant="heading" style={styles.questionText}>
          {card.question}
        </AppText>

        {!answerShown ? (
          <View style={styles.revealArea}>
            <Divider />
            <AppText variant="bodySmall" color={colors.inkSoft} align="center">
              {copy.revision.revealHint}
            </AppText>
            <Button
              label={copy.revision.showAnswer}
              icon="eye-outline"
              variant="secondary"
              onPress={() => setAnswerShown(true)}
            />
          </View>
        ) : (
          <View style={styles.answerArea}>
            <Divider />
            <AppText variant="eyebrow" color={colors.inkSoft}>
              {copy.revision.answer}
            </AppText>
            <AppText variant="body">{card.answer}</AppText>

            <View style={styles.excerptBox}>
              <AppText variant="eyebrow" color={colors.mossDeep}>
                {copy.revision.sourceExcerpt}
              </AppText>
              <AppText variant="bodySmall" color={colors.ink}>
                {card.source_excerpt}
              </AppText>
            </View>

            {card.flagged ? (
              <View style={styles.flagNotice}>
                <Ionicons name="flag" size={15} color={colors.clayDeep} />
                <AppText variant="caption" color={colors.clayDeep} style={styles.grow}>
                  {flagNotice ?? copy.revision.flagged}
                </AppText>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.revision.flag}
                onPress={() => {
                  setFlagError(null);
                  setFlagOpen(true);
                }}
                hitSlop={8}
                style={({ pressed }) => [styles.flagButton, pressed && styles.pressed]}
              >
                <Ionicons name="flag-outline" size={15} color={colors.inkSoft} />
                <AppText variant="label" color={colors.inkSoft}>
                  {copy.revision.flag}
                </AppText>
              </Pressable>
            )}

            {flagNotice && card.flagged ? null : flagNotice ? (
              <AppText variant="caption" color={colors.mossDeep}>
                {flagNotice}
              </AppText>
            ) : null}

            <Divider />

            {ratedError ? <ErrorBanner message={ratedError} /> : null}

            <View style={styles.ratingBlock}>
              <AppText variant="label">{copy.revision.ratingPrompt}</AppText>
              <View style={styles.ratingRow}>
                <Button
                  label={copy.revision.again}
                  icon="refresh"
                  variant="secondary"
                  loading={pendingRating === "again"}
                  disabled={pendingRating !== null}
                  onPress={() => {
                    void handleRate("again");
                  }}
                  style={styles.grow}
                />
                <Button
                  label={copy.revision.known}
                  icon="checkmark"
                  variant="primary"
                  loading={pendingRating === "known"}
                  disabled={pendingRating !== null}
                  onPress={() => {
                    void handleRate("known");
                  }}
                  style={styles.grow}
                />
              </View>
              <View style={styles.hintsRow}>
                <AppText variant="caption" color={colors.inkSoft} style={styles.grow}>
                  {copy.revision.againHint}
                </AppText>
                <AppText
                  variant="caption"
                  color={colors.inkSoft}
                  style={[styles.grow, styles.hintRight]}
                >
                  {copy.revision.knownHint}
                </AppText>
              </View>
            </View>
          </View>
        )}
      </Surface>

      <Modal
        visible={flagOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!flagChoice) {
            setFlagOpen(false);
          }
        }}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            accessibilityLabel={copy.common.close}
            onPress={() => {
              if (!flagChoice) {
                setFlagOpen(false);
              }
            }}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <AppText variant="heading">{copy.revision.flagSheetTitle}</AppText>
            <AppText variant="bodySmall" color={colors.inkSoft}>
              {copy.revision.flagSheetBody}
            </AppText>
            {flagError ? <ErrorBanner message={flagError} /> : null}
            <Pressable
              accessibilityRole="button"
              disabled={flagChoice !== null}
              onPress={() => {
                void submitFlag("answer_wrong");
              }}
              style={({ pressed }) => [
                styles.flagOption,
                pressed && styles.pressed,
                flagChoice !== null && styles.disabled
              ]}
            >
              <View style={styles.flagOptionIcon}>
                <Ionicons name="close-circle-outline" size={21} color={colors.clayDeep} />
              </View>
              <AppText variant="label" style={styles.grow}>
                {copy.revision.flagWrong}
              </AppText>
              {flagChoice === "answer_wrong" ? (
                <ActivityIndicator size="small" color={colors.moss} />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={flagChoice !== null}
              onPress={() => {
                void submitFlag("excerpt_unsupported");
              }}
              style={({ pressed }) => [
                styles.flagOption,
                pressed && styles.pressed,
                flagChoice !== null && styles.disabled
              ]}
            >
              <View style={styles.flagOptionIcon}>
                <Ionicons name="unlink-outline" size={21} color={colors.clayDeep} />
              </View>
              <AppText variant="label" style={styles.grow}>
                {copy.revision.flagUnsupported}
              </AppText>
              {flagChoice === "excerpt_unsupported" ? (
                <ActivityIndicator size="small" color={colors.moss} />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />
              )}
            </Pressable>
            <Button
              label={copy.common.cancel}
              variant="quiet"
              disabled={flagChoice !== null}
              onPress={() => setFlagOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grow: {
    flex: 1
  },
  content: {
    gap: spacing.lg
  },
  errorContent: {
    flex: 1,
    gap: spacing.xl
  },
  missingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  missingButton: {
    marginTop: spacing.md,
    alignSelf: "stretch"
  },
  stepArea: {
    gap: spacing.sm
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md
  },
  questionCard: {
    padding: spacing.xl,
    gap: spacing.lg
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md
  },
  questionText: {
    fontSize: 24,
    lineHeight: 31
  },
  revealArea: {
    gap: spacing.md
  },
  answerArea: {
    gap: spacing.md
  },
  excerptBox: {
    gap: spacing.xs + 2,
    backgroundColor: colors.mossSoft,
    borderRadius: radius.md,
    padding: spacing.md
  },
  flagButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: spacing.xs
  },
  flagNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: colors.claySoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  pressed: {
    opacity: 0.78
  },
  disabled: {
    opacity: 0.5
  },
  ratingBlock: {
    gap: spacing.sm
  },
  ratingRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  hintsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  hintRight: {
    textAlign: "right"
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.overlay
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    alignSelf: "center",
    marginBottom: spacing.xs
  },
  flagOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md
  },
  flagOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.claySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  summaryContent: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl
  },
  summaryHero: {
    alignItems: "center",
    justifyContent: "flex-end",
    height: 190,
    overflow: "hidden"
  },
  summaryOrb: {
    position: "absolute",
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: colors.mossSoft,
    bottom: -70
  },
  summaryHeading: {
    alignItems: "center",
    gap: spacing.xs
  },
  companionBubble: {
    borderColor: colors.moss + "33",
    gap: spacing.xs
  },
  summaryCard: {
    gap: spacing.md
  },
  summaryBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  summaryActions: {
    gap: spacing.sm,
    marginTop: spacing.xs
  }
});
