import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { colors, radius, spacing } from "@/theme";
import { AppText, IconButton, IconName, PebbleInput } from "@/components/ui";

interface PasswordInputProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hasError?: boolean;
  returnKeyType?: "done" | "go" | "next";
  onSubmitEditing?: () => void;
  testID?: string;
}

export function PasswordInput({
  value,
  onChangeText,
  placeholder = copy.auth.passwordPlaceholder,
  hasError = false,
  returnKeyType = "done",
  onSubmitEditing,
  testID
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.wrap}>
      <PebbleInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        hasError={hasError}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        inputStyle={styles.input}
      />
      <IconButton
        icon={visible ? "eye-off-outline" : "eye-outline"}
        accessibilityLabel={visible ? copy.auth.hidePassword : copy.auth.showPassword}
        onPress={() => setVisible((current) => !current)}
        color={colors.inkSoft}
        size={40}
        style={styles.toggle}
      />
    </View>
  );
}

export function FormNote({
  icon = "information-circle-outline",
  text
}: {
  icon?: IconName;
  text: string;
}) {
  return (
    <View style={styles.noteRow}>
      <Ionicons name={icon} size={18} color={colors.inkSoft} />
      <AppText variant="caption" color={colors.inkSoft} style={styles.noteText}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    justifyContent: "center"
  },
  input: {
    paddingRight: 52
  },
  toggle: {
    position: "absolute",
    right: 5
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md
  },
  noteText: {
    flex: 1
  }
});
