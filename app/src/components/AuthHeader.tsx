import React from "react";
import { StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { colors, radius, spacing } from "@/theme";
import { AppText } from "@/components/ui";

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <View
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: size / 2 }
      ]}
    >
      <Ionicons name="leaf" size={size * 0.52} color={colors.paper} />
    </View>
  );
}

export function AuthHeader({
  eyebrow,
  title,
  body
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.brandRow}>
        <BrandMark />
        <AppText variant="subheading">Pebble</AppText>
      </View>
      <AppText variant="eyebrow" color={colors.moss} style={styles.eyebrow}>
        {eyebrow}
      </AppText>
      <AppText variant="title">{title}</AppText>
      <AppText variant="body" color={colors.inkSoft}>
        {body}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  mark: {
    backgroundColor: colors.moss,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md
  },
  eyebrow: {
    marginTop: spacing.sm
  }
});
