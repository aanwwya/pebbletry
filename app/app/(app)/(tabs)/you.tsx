import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { messageForError } from "@/lib/api";
import { formatLongDate, initialsForEmail } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";
import {
  AppText,
  Badge,
  Button,
  ErrorBanner,
  Screen,
  SectionHeader,
  Surface
} from "@/components/ui";
import { LoadingScreen } from "@/components/LoadingScreen";

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={17} color={colors.mossDeep} />
      </View>
      <View style={styles.grow}>
        <AppText variant="caption" color={colors.inkSoft}>
          {label}
        </AppText>
        <AppText variant="bodySmall">{value}</AppText>
      </View>
    </View>
  );
}

function ConsentLine({ text }: { text: string }) {
  return (
    <View style={styles.consentLine}>
      <Ionicons name="checkmark-circle" size={18} color={colors.moss} />
      <AppText variant="bodySmall" color={colors.ink} style={styles.grow}>
        {text}
      </AppText>
    </View>
  );
}

export default function YouScreen() {
  const { account, signOut, deleteAccount, authMode } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!account || deleting) {
    return <LoadingScreen label={deleting ? copy.you.deleting : copy.common.loading} />;
  }

  const consent = account.consent;
  const initials = initialsForEmail(account.email);

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    setActionError(null);
    try {
      queryClient.clear();
      await signOut();
    } catch (caught) {
      setSigningOut(false);
      setActionError(messageForError(caught));
    }
  };

  const performDelete = async () => {
    if (deleting) {
      return;
    }
    setActionError(null);
    setDeleting(true);
    try {
      await deleteAccount();
      queryClient.clear();
    } catch (caught) {
      setDeleting(false);
      setActionError(messageForError(caught, copy.you.deleteError));
    }
  };

  const confirmDelete = () => {
    Alert.alert(copy.you.deleteTitle, copy.you.deleteBody, [
      { text: copy.common.cancel, style: "cancel" },
      {
        text: copy.you.deleteConfirm,
        style: "destructive",
        onPress: () => {
          void performDelete();
        }
      }
    ]);
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.you.eyebrow}
        </AppText>
        <AppText variant="title">{copy.you.title}</AppText>
      </View>

      <Surface style={styles.profile}>
        <View style={styles.avatar}>
          <AppText variant="heading" color={colors.mossDeep}>
            {initials}
          </AppText>
        </View>
        <View style={styles.grow}>
          <AppText variant="subheading" numberOfLines={1}>
            {account.email}
          </AppText>
          <AppText variant="caption" color={colors.inkSoft}>
            {copy.you.memberSince} {formatLongDate(account.created_at)}
          </AppText>
        </View>
      </Surface>

      {actionError ? <ErrorBanner message={actionError} /> : null}

      <View style={styles.section}>
        <AppText variant="eyebrow" color={colors.inkSoft}>
          {copy.you.accountSection}
        </AppText>
        <Surface style={styles.card}>
          <InfoRow icon="mail-outline" label={copy.auth.emailLabel} value={account.email} />
          <View style={styles.divider} />
          <InfoRow icon="globe-outline" label={copy.you.timezone} value={account.timezone} />
        </Surface>
      </View>

      <View style={styles.section}>
        <AppText variant="eyebrow" color={colors.inkSoft}>
          {copy.you.consentSection}
        </AppText>
        <Surface style={styles.card}>
          <View style={styles.consentHeader}>
            <Badge
              label={consent ? copy.you.consentGiven : copy.you.consentPending}
              tone={consent ? "moss" : "amber"}
              icon={consent ? "shield-checkmark-outline" : "alert-circle-outline"}
            />
          </View>
          {consent ? (
            <>
              <ConsentLine text={copy.you.consentAge} />
              <ConsentLine text={copy.you.consentProcessing} />
              <ConsentLine text={copy.you.consentStorage} />
              <View style={styles.divider} />
              <View style={styles.consentMeta}>
                <AppText variant="caption" color={colors.inkSoft}>
                  {copy.you.consentVersion} {consent.policy_version}
                </AppText>
                <AppText variant="caption" color={colors.inkSoft}>
                  {formatLongDate(consent.accepted_at)}
                </AppText>
              </View>
            </>
          ) : (
            <AppText variant="bodySmall" color={colors.inkSoft}>
              {copy.consent.body}
            </AppText>
          )}
        </Surface>
      </View>

      <View style={styles.section}>
        <SectionHeader title={copy.you.historyRow} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.you.historyRow}
          onPress={() => router.push("/history")}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        >
          <View style={styles.infoIcon}>
            <Ionicons name="time-outline" size={18} color={colors.mossDeep} />
          </View>
          <View style={styles.grow}>
            <AppText variant="label">{copy.you.historyRow}</AppText>
            <AppText variant="caption" color={colors.inkSoft}>
              {copy.you.historyRowHint}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />
        </Pressable>
      </View>

      {authMode === "local" ? (
        <Surface tone="muted" style={styles.note}>
          <Ionicons name="phone-portrait-outline" size={19} color={colors.inkSoft} />
          <View style={styles.grow}>
            <AppText variant="label">{copy.you.localNoteTitle}</AppText>
            <AppText variant="caption" color={colors.inkSoft}>
              {copy.you.localNoteBody}
            </AppText>
          </View>
        </Surface>
      ) : null}

      <Surface style={styles.note}>
        <Ionicons name="leaf-outline" size={19} color={colors.mossDeep} />
        <View style={styles.grow}>
          <AppText variant="label">{copy.you.aboutTitle}</AppText>
          <AppText variant="caption" color={colors.inkSoft}>
            {copy.you.aboutBody}
          </AppText>
        </View>
      </Surface>

      <View style={styles.actions}>
        <Button
          label={signingOut ? copy.common.loading : copy.you.signOut}
          icon="log-out-outline"
          variant="secondary"
          loading={signingOut}
          disabled={signingOut || deleting}
          onPress={() => {
            void handleSignOut();
          }}
        />
        <Button
          label={copy.you.deleteAccount}
          icon="trash-outline"
          variant="dangerOutline"
          disabled={signingOut || deleting}
          onPress={confirmDelete}
        />
      </View>

      <AppText variant="caption" color={colors.inkFaint} align="center">
        {copy.common.version}
      </AppText>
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
    gap: spacing.xs + 2,
    paddingTop: spacing.sm
  },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  section: {
    gap: spacing.sm
  },
  card: {
    gap: spacing.md
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line
  },
  consentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  consentLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm
  },
  consentMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap"
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg
  },
  pressed: {
    opacity: 0.8
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  actions: {
    gap: spacing.sm
  }
});
