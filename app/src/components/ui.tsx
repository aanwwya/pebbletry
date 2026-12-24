import React, { ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { copy } from "@/copy";
import { colors, fonts, radius, shadow, softShadow, spacing } from "@/theme";
import { CardStatus } from "@/types";

export type IconName = keyof typeof Ionicons.glyphMap;

type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "subheading"
  | "body"
  | "bodySmall"
  | "caption"
  | "label"
  | "eyebrow"
  | "button";

const textVariants: Record<TextVariant, TextStyle> = {
  display: {
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -0.7
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 31,
    lineHeight: 37,
    letterSpacing: -0.4
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.2
  },
  subheading: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 17,
    lineHeight: 24
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 23.5
  },
  bodySmall: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20
  },
  caption: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 19
  },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.35
  },
  button: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15.5,
    lineHeight: 20
  }
};

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
  align?: TextStyle["textAlign"];
}

export function AppText({
  variant = "body",
  color = colors.ink,
  align,
  style,
  ...rest
}: AppTextProps) {
  return <Text {...rest} style={[textVariants[variant], { color, textAlign: align }, style]} />;
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerOutline" | "quiet";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const buttonColors: Record<
  ButtonVariant,
  { background: string; border: string; text: string; icon: string }
> = {
  primary: {
    background: colors.moss,
    border: colors.moss,
    text: colors.white,
    icon: colors.white
  },
  secondary: {
    background: colors.surface,
    border: colors.lineStrong,
    text: colors.ink,
    icon: colors.ink
  },
  ghost: {
    background: "transparent",
    border: "transparent",
    text: colors.moss,
    icon: colors.moss
  },
  danger: {
    background: colors.danger,
    border: colors.danger,
    text: colors.white,
    icon: colors.white
  },
  dangerOutline: {
    background: colors.surface,
    border: "#DDB8B1",
    text: colors.danger,
    icon: colors.danger
  },
  quiet: {
    background: "transparent",
    border: "transparent",
    text: colors.inkSoft,
    icon: colors.inkSoft
  }
};

const buttonHeights: Record<ButtonSize, number> = {
  sm: 42,
  md: 52,
  lg: 56
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  disabled = false,
  loading = false,
  fullWidth = true,
  style,
  testID
}: ButtonProps) {
  const palette = buttonColors[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: buttonHeights[size],
          backgroundColor: palette.background,
          borderColor: palette.border,
          alignSelf: fullWidth ? "stretch" : "flex-start",
          paddingHorizontal: size === "sm" ? spacing.lg : spacing.xl
        },
        pressed && styles.buttonPressed,
        isDisabled && styles.buttonDisabled,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} style={styles.buttonIcon} />
      ) : icon ? (
        <Ionicons
          name={icon}
          size={size === "sm" ? 16 : 18}
          color={palette.icon}
          style={styles.buttonIcon}
        />
      ) : null}
      <AppText variant="button" color={palette.text} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  backgroundColor?: string;
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color = colors.ink,
  backgroundColor = "transparent",
  size = 44,
  disabled = false,
  style
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor
        },
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
        style
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </Pressable>
  );
}

interface SurfaceProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: "surface" | "muted" | "moss" | "clay" | "paper";
  padded?: boolean;
  elevated?: boolean;
}

const surfaceTones = {
  surface: colors.surface,
  muted: colors.surfaceMuted,
  moss: colors.mossSoft,
  clay: colors.claySoft,
  paper: colors.paperDeep
};

export function Surface({
  children,
  style,
  tone = "surface",
  padded = true,
  elevated = false
}: SurfaceProps) {
  return (
    <View
      style={[
        styles.surface,
        { backgroundColor: surfaceTones[tone] },
        padded && styles.surfacePadded,
        elevated && shadow,
        style
      ]}
    >
      {children}
    </View>
  );
}

export type BadgeTone = "neutral" | "moss" | "clay" | "amber" | "slate" | CardStatus | "flagged";

const badgeTones: Record<BadgeTone, { background: string; text: string }> = {
  neutral: { background: colors.surfaceMuted, text: colors.inkSoft },
  moss: { background: colors.mossSoft, text: colors.mossDeep },
  clay: { background: colors.claySoft, text: colors.clayDeep },
  amber: { background: colors.amberSoft, text: colors.amber },
  slate: { background: colors.slateSoft, text: colors.slate },
  new: { background: colors.slateSoft, text: colors.slate },
  known: { background: colors.mossSoft, text: colors.mossDeep },
  needs_revision: { background: colors.amberSoft, text: colors.amber },
  flagged: { background: colors.claySoft, text: colors.clayDeep }
};

export function Badge({
  label,
  tone = "neutral",
  icon
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}) {
  const palette = badgeTones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      {icon ? <Ionicons name={icon} size={12} color={palette.text} /> : null}
      <AppText variant="caption" color={palette.text} style={styles.badgeText}>
        {label}
      </AppText>
    </View>
  );
}

export function StatusBadge({ status }: { status: CardStatus }) {
  return <Badge label={copy.status[status]} tone={status} />;
}

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  backgroundColor?: string;
  horizontalPadding?: boolean;
}

export function Screen({
  children,
  scroll = true,
  contentStyle,
  footer,
  backgroundColor = colors.paper,
  horizontalPadding = true
}: ScreenProps) {
  const padding = horizontalPadding ? styles.screenPadding : undefined;
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[padding, styles.scrollContent, footer ? null : styles.scrollContentEnd, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padding, contentStyle]}>{children}</View>
  );
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor }]} edges={["top", "left", "right"]}>
      {body}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

interface TopBarProps {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
}

export function TopBar({ title, onBack, right }: TopBarProps) {
  const router = useRouter();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };
  return (
    <View style={styles.topBar}>
      <IconButton
        icon="chevron-back"
        accessibilityLabel="Go back"
        onPress={handleBack}
        backgroundColor={colors.surface}
      />
      <AppText variant="subheading" numberOfLines={1} style={styles.topBarTitle}>
        {title ?? ""}
      </AppText>
      {right ?? <View style={styles.topBarSpacer} />}
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="subheading" style={styles.flex}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [pressed && styles.buttonPressed]}
        >
          <AppText variant="label" color={colors.moss}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = copy.common.retry
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <View style={styles.errorBanner} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
      <AppText variant="bodySmall" color={colors.clayDeep} style={styles.errorBannerText}>
        {message}
      </AppText>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
          <AppText variant="label" color={colors.clayDeep}>
            {retryLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon = "leaf-outline",
  title,
  body,
  actionLabel,
  onAction
}: {
  icon?: IconName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.moss} />
      </View>
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText variant="body" color={colors.inkSoft} align="center" style={styles.emptyBody}>
        {body}
      </AppText>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

export function LoadingState({ label = copy.common.loading }: { label?: string }) {
  return (
    <View style={styles.loadingState} accessibilityLabel={label}>
      <ActivityIndicator color={colors.moss} />
      <AppText variant="bodySmall" color={colors.inkSoft}>
        {label}
      </AppText>
    </View>
  );
}

type InputProps = TextInputProps & {
  hasError?: boolean;
  inputStyle?: StyleProp<TextStyle>;
};

export function PebbleInput({
  hasError = false,
  multiline = false,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...rest}
      multiline={multiline}
      placeholderTextColor={colors.inkFaint}
      selectionColor={colors.moss}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        styles.input,
        multiline && styles.inputMultiline,
        focused && styles.inputFocused,
        hasError && styles.inputError,
        inputStyle
      ]}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  optional,
  children
}: {
  label: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <AppText variant="label">{label}</AppText>
        {optional ? (
          <AppText variant="caption" color={colors.inkFaint}>
            Optional
          </AppText>
        ) : null}
      </View>
      {children}
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color={colors.inkSoft}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function StepDots({
  total,
  current,
  answered
}: {
  total: number;
  current: number | null;
  answered: number;
}) {
  const items = Array.from({ length: Math.max(0, total) }, (_, index) => index + 1);
  return (
    <View
      style={styles.stepDots}
      accessibilityRole="adjustable"
      accessibilityLabel={`Card ${current ?? 0} of ${total}, ${answered} Rated`}
    >
      {items.map((index) => {
        const isCurrent = current === index;
        const isDone = index <= answered && !isCurrent;
        return (
          <View
            key={index}
            style={[
              styles.stepDot,
              isDone && styles.stepDotDone,
              isCurrent && styles.stepDotCurrent
            ]}
          />
        );
      })}
    </View>
  );
}

export function StatTile({
  value,
  label,
  tone = "surface"
}: {
  value: string | number;
  label: string;
  tone?: "surface" | "moss" | "clay" | "muted";
}) {
  return (
    <View style={[styles.statTile, { backgroundColor: surfaceTones[tone] }]}>
      <AppText variant="heading" color={tone === "moss" ? colors.mossDeep : colors.ink}>
        {value}
      </AppText>
      <AppText variant="caption" color={colors.inkSoft} numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export const uiStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center"
  },
  rowGap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  cardGap: {
    gap: spacing.md
  }
});

const styles = StyleSheet.create({
  flex: {
    flex: 1
  },
  screenPadding: {
    paddingHorizontal: spacing.xl
  },
  scrollContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg
  },
  scrollContentEnd: {
    paddingBottom: 56
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.paper,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl
  },
  buttonPressed: {
    opacity: 0.78
  },
  buttonDisabled: {
    opacity: 0.45
  },
  buttonIcon: {
    marginRight: spacing.sm
  },
  iconButton: {
    alignItems: "center",
    justifyContent: "center"
  },
  surface: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg
  },
  surfacePadded: {
    padding: spacing.lg
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill
  },
  badgeText: {
    fontFamily: fonts.bodySemiBold
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md
  },
  topBarTitle: {
    flex: 1,
    textAlign: "center"
  },
  topBarSpacer: {
    width: 44
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    marginTop: spacing.sm
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#EBC7BF"
  },
  errorBannerText: {
    flex: 1
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.mossSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm
  },
  emptyBody: {
    maxWidth: 300
  },
  emptyAction: {
    marginTop: spacing.md,
    alignSelf: "stretch"
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.xxxl * 2
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.ink
  },
  inputFocused: {
    borderColor: colors.moss,
    borderWidth: 1.5
  },
  inputError: {
    borderColor: colors.danger
  },
  inputMultiline: {
    minHeight: 160,
    textAlignVertical: "top",
    paddingTop: spacing.md
  },
  field: {
    gap: spacing.xs + 2
  },
  fieldLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  stepDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
    minHeight: 12
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.lineStrong
  },
  stepDotDone: {
    backgroundColor: colors.moss,
    opacity: 0.45
  },
  stepDotCurrent: {
    width: 22,
    backgroundColor: colors.moss,
    opacity: 1
  },
  statTile: {
    flex: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: 86,
    justifyContent: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: spacing.xs
  }
});

export { softShadow };
