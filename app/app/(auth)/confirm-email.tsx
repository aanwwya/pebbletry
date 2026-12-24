import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { colors, radius, spacing } from "@/theme";
import { AppText, Button, Screen, TopBar } from "@/components/ui";

export default function ConfirmEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === "string" ? params.email : "";

  return (
    <Screen contentStyle={styles.content}>
      <TopBar title="" />
      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <Ionicons name="mail-unread-outline" size={34} color={colors.mossDeep} />
        </View>
        <AppText variant="title" align="center">
          {copy.auth.confirmEmailTitle}
        </AppText>
        <AppText variant="body" color={colors.inkSoft} align="center">
          {copy.auth.confirmEmailBody}
        </AppText>
        {email ? (
          <View style={styles.emailPill}>
            <Ionicons name="mail-outline" size={15} color={colors.mossDeep} />
            <AppText variant="label" color={colors.mossDeep} numberOfLines={1}>
              {email}
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={copy.auth.backToSignIn}
          onPress={() => router.replace("/sign-in")}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/sign-up")}
          hitSlop={8}
          style={styles.link}
        >
          <AppText variant="label" color={colors.moss}>
            {copy.auth.createAccount}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    flexGrow: 1
  },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.xxl
  },
  iconWrap: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm
  },
  emailPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    maxWidth: "100%"
  },
  actions: {
    gap: spacing.md,
    alignItems: "center",
    paddingBottom: spacing.lg
  },
  link: {
    padding: spacing.xs
  }
});
