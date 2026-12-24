export const colors = {
  paper: "#F7F2E8",
  paperDeep: "#EFE8D9",
  surface: "#FFFCF5",
  surfaceMuted: "#F2EBDD",
  ink: "#22261F",
  inkSoft: "#62675D",
  inkFaint: "#8B8F84",
  line: "#E4DBCB",
  lineStrong: "#D4C8B3",
  moss: "#4D6B52",
  mossDeep: "#314736",
  mossSoft: "#DFE9DC",
  clay: "#B96648",
  clayDeep: "#8A452F",
  claySoft: "#F5E0D5",
  amber: "#A9782A",
  amberSoft: "#F4E8CE",
  slate: "#52687A",
  slateSoft: "#E2EAF0",
  danger: "#A94438",
  dangerSoft: "#F7DFDA",
  white: "#FFFFFF",
  overlay: "rgba(28, 31, 25, 0.48)",
  shadow: "#3A2E1F"
};

export const fonts = {
  display: "Fraunces_600SemiBold",
  displayMedium: "Fraunces_500Medium",
  body: "DMSans_400Regular",
  bodyMedium: "DMSans_500Medium",
  bodySemiBold: "DMSans_600SemiBold",
  bodyBold: "DMSans_700Bold"
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36
};

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 30,
  pill: 999
};

export const shadow = {
  shadowColor: colors.shadow,
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3
};

export const softShadow = {
  shadowColor: colors.shadow,
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 1
};

export type StatusTone = "new" | "known" | "needs_revision" | "flagged";
