import React, { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View
} from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { messageForError } from "@/lib/api";
import { colors, spacing } from "@/theme";
import {
  AppText,
  Button,
  ErrorBanner,
  Field,
  PebbleInput,
  Screen,
  TopBar
} from "@/components/ui";
import { AuthHeader } from "@/components/AuthHeader";
import { FormNote, PasswordInput } from "@/components/PasswordInput";

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) {
      return;
    }
    const trimmedEmail = email.trim();
    let invalid = false;
    if (!trimmedEmail) {
      setEmailError(copy.auth.emailRequired);
      invalid = true;
    } else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setEmailError(copy.errors.invalid_email);
      invalid = true;
    } else {
      setEmailError(null);
    }
    if (!password) {
      setPasswordError(copy.auth.passwordRequired);
      invalid = true;
    } else {
      setPasswordError(null);
    }
    setGeneralError(null);
    if (invalid) {
      return;
    }
    Keyboard.dismiss();
    setSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
    } catch (error) {
      setGeneralError(messageForError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen contentStyle={styles.content}>
        <TopBar title="" />
        <AuthHeader
          eyebrow="WELCOME BACK"
          title={copy.auth.signInTitle}
          body={copy.auth.signInBody}
        />

        {generalError ? <ErrorBanner message={generalError} /> : null}

        <View style={styles.form}>
          <Field label={copy.auth.emailLabel} error={emailError}>
            <PebbleInput
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (emailError) {
                  setEmailError(null);
                }
                if (generalError) {
                  setGeneralError(null);
                }
              }}
              placeholder={copy.auth.emailPlaceholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              hasError={Boolean(emailError)}
            />
          </Field>

          <Field label={copy.auth.passwordLabel} error={passwordError}>
            <PasswordInput
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (passwordError) {
                  setPasswordError(null);
                }
                if (generalError) {
                  setGeneralError(null);
                }
              }}
              hasError={Boolean(passwordError)}
              onSubmitEditing={() => {
                void submit();
              }}
            />
          </Field>

          <Button
            label={submitting ? copy.auth.signingIn : copy.auth.signIn}
            onPress={() => {
              void submit();
            }}
            loading={submitting}
            disabled={submitting}
          />

          <View style={styles.switchRow}>
            <AppText variant="bodySmall" color={colors.inkSoft}>
              {copy.auth.newHere}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/sign-up")}
              hitSlop={8}
            >
              <AppText variant="label" color={colors.moss}>
                {copy.auth.createAccount}
              </AppText>
            </Pressable>
          </View>
        </View>

        <FormNote icon="shield-checkmark-outline" text={copy.auth.ageNote} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.paper
  },
  content: {
    gap: spacing.xl
  },
  form: {
    gap: spacing.lg
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: spacing.xs + 2
  }
});
