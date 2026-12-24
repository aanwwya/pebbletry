import React from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { colors, radius, spacing } from "@/theme";
import { AppText, Badge, Button, IconName, Screen } from "@/components/ui";
import { PebbleCompanion } from "@/components/PebbleCompanion";
import { BrandMark } from "@/components/AuthHeader";

const points: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "document-text-outline",
    title: copy.auth.pointMaterialTitle,
    body: copy.auth.pointMaterialBody
  },
  {
    icon: "layers-outline",
    title: copy.auth.pointDeckTitle,
    body: copy.auth.pointDeckBody
  },
  {
    icon: "refresh-outline",
    title: copy.auth.pointRevisionTitle,
    body: copy.auth.pointRevisionBody
  }
];

export default function WelcomeScreen() {
  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.brandRow}>
        <BrandMark size={30} />
        <AppText variant="subheading">Pebble</AppText>
        <View style={styles.flex} />
        <Badge label={copy.brand.beta} tone="moss" icon="shield-checkmark-outline" />
      </View>

      <View style={styles.hero}>
        <View style={[styles.orb, styles.orbTop]} />
        <View style={[styles.orb, styles.orbBottom]} />
        <View style={styles.heroBadge}>
          <Ionicons name="sparkles-outline" size={13} color={colors.mossDeep} />
          <AppText variant="caption" color={colors.mossDeep} style={styles.heroBadgeText}>
            Grounded in your material
          </AppText>
        </View>
        <PebbleCompanion pose="idle" size={184} />
      </View>

      <View style={styles.heroCopy}>
        <AppText variant="eyebrow" color={colors.moss}>
          {copy.auth.welcomeEyebrow}
        </AppText>
        <AppText variant="display">{copy.auth.welcomeTitle}</AppText>
        <AppText variant="body" color={colors.inkSoft}>
          {copy.auth.welcomeBody}
        </AppText>
      </View>

      <View style={styles.points}>
        {points.map((point) => (
          <View key={point.title} style={styles.pointRow}>
            <View style={styles.pointIcon}>
              <Ionicons name={point.icon} size={19} color={colors.mossDeep} />
            </View>
            <View style={styles.flex}>
              <AppText variant="label">{point.title}</AppText>
              <AppText variant="caption" color={colors.inkSoft}>
                {point.body}
              </AppText>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Button
          label={copy.auth.createAccount}
          icon="arrow-forward"
          onPress={() => router.push("/sign-up")}
        />
        <Button
          label={copy.auth.signIn}
          variant="secondary"
          onPress={() => router.push("/sign-in")}
        />
        <AppText variant="caption" color={colors.inkFaint} align="center" style={styles.ageNote}>
          {copy.auth.ageNote}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.md,
    gap: spacing.xl
  },
  flex: {
    flex: 1
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  hero: {
    height: 224,
    borderRadius: radius.xl,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
    paddingBottom: spacing.sm
  },
  orb: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: colors.surface,
    opacity: 0.55
  },
  orbTop: {
    width: 150,
    height: 150,
    top: -56,
    left: -38
  },
  orbBottom: {
    width: 200,
    height: 200,
    right: -70,
    bottom: -92
  },
  heroBadge: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill
  },
  heroBadgeText: {
    fontFamily: "DMSans_600SemiBold"
  },
  heroCopy: {
    gap: spacing.sm
  },
  points: {
    gap: spacing.md
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  pointIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  ageNote: {
    marginTop: spacing.xs
  }
});
