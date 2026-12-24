import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { CONSENT_VERSION } from "@/config";
import { copy } from "@/copy";
import { messageForError } from "@/lib/api";
import { colors, radius, spacing } from "@/theme";
import { AppText, Button, ErrorBanner, Screen } from "@/components/ui";
import { BrandMark } from "@/components/AuthHeader";

interface ConsentState {
  age: boolean;
  processing: boolean;
  storage: boolean;
}

function ConsentRow({
  checked,
  onToggle,
  title,
  body
}: {
  checked: boolean;
  onToggle: () => void;
  title: string;
  body: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={title}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.row,
        checked && styles.rowChecked,
        pressed && styles.rowPressed
      ]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
      </View>
      <View style={styles.rowText}>
        <AppText variant="label">{title}</AppText>
        <AppText variant="bodySmall" color={colors.inkSoft}>
          {body}
        </AppText>
      </View>
    </Pressable>
  );
}

export default function ConsentScreen() {
  const { account, giveConsent, signOut } = useAuth();
  const [checked, setChecked] = useState<ConsentState>({
    age: false,
    processing: false,
    storage: false
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const allChecked = checked.age && checked.processing && checked.storage;

  const toggle = (key: keyof ConsentState) => {
    setError(null);
    setChecked((current) => ({ ...current, [key]: !current[key] }));
  };

  const submit = async () => {
    if (!allChecked || submitting) {
      setError(copy.consent.incomplete);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await giveConsent({
        age_18_plus: checked.age,
        third_party_processing: checked.processing,
        data_storage: checked.storage
      });
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <Button
            label={submitting ? copy.consent.agreeing : copy.consent.agree}
            onPress={() => {
              void submit();
            }}
            loading={submitting}
            disabled={!allChecked || submitting}
          />
          <AppText variant="caption" color={colors.inkFaint} align="center">
            {copy.consent.version} {CONSENT_VERSION}
          </AppText>
        </View>
      }
    >
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <BrandMark size={30} />
          <AppText variant="subheading">Pebble</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void signOut();
          }}
          hitSlop={8}
          style={({ pressed }) => [pressed && styles.rowPressed]}
        >
          <AppText variant="label" color={colors.inkSoft}>
            {copy.consent.signOut}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.heading}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.consent.eyebrow}
        </AppText>
        <AppText variant="title">{copy.consent.title}</AppText>
        <AppText variant="body" color={colors.inkSoft}>
          {copy.consent.body}
        </AppText>
        {account?.email ? (
          <AppText variant="caption" color={colors.inkFaint}>
            {account.email}
          </AppText>
        ) : null}
      </View>

      {error ? <ErrorBanner message={error} /> : null}

      <View style={styles.rows}>
        <ConsentRow
          checked={checked.age}
          onToggle={() => toggle("age")}
          title={copy.consent.ageTitle}
          body={copy.consent.ageBody}
        />
        <ConsentRow
          checked={checked.processing}
          onToggle={() => toggle("processing")}
          title={copy.consent.processingTitle}
          body={copy.consent.processingBody}
        />
        <ConsentRow
          checked={checked.storage}
          onToggle={() => toggle("storage")}
          title={copy.consent.storageTitle}
          body={copy.consent.storageBody}
        />
      </View>

      <View style={styles.privacyNote}>
        <Ionicons name="lock-closed-outline" size={18} color={colors.mossDeep} />
        <AppText variant="caption" color={colors.mossDeep} style={styles.privacyText}>
          {copy.consent.privacyNote}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.lg
  },
  topRow: {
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
  heading: {
    gap: spacing.sm
  },
  rows: {
    gap: spacing.md
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg
  },
  rowChecked: {
    borderColor: colors.moss,
    backgroundColor: "#FBFCF7"
  },
  rowPressed: {
    opacity: 0.78
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1
  },
  checkboxChecked: {
    backgroundColor: colors.moss,
    borderColor: colors.moss
  },
  rowText: {
    flex: 1,
    gap: spacing.xs
  },
  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.mossSoft,
    borderRadius: radius.md,
    padding: spacing.md
  },
  privacyText: {
    flex: 1
  },
  footer: {
    gap: spacing.sm
  }
});
