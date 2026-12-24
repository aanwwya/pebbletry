import React from "react";
import { StyleSheet, View, ActivityIndicator } from "react-native";

import { copy } from "@/copy";
import { colors, spacing } from "@/theme";
import { AppText } from "@/components/ui";
import { PebbleCompanion } from "@/components/PebbleCompanion";

export function LoadingScreen({ label = copy.common.loading }: { label?: string }) {
  return (
    <View style={styles.container} accessibilityLabel={label}>
      <PebbleCompanion pose="idle" size={112} decorative />
      <ActivityIndicator color={colors.moss} />
      <AppText variant="bodySmall" color={colors.inkSoft}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
    gap: spacing.md,
    padding: spacing.xl
  }
});
