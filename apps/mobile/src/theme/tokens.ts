export const colors = {
  forest: "#1B4332",
  forestDark: "#122E22",
  mint: "#40916C",
  mintSoft: "#D8F3DC",
  mintTint: "#EDF7F0",
  canvas: "#F7F7F2",
  surface: "#FFFFFF",
  surfaceMuted: "#F0F2EC",
  charcoal: "#1C2420",
  mutedText: "#5C6B63",
  subtleText: "#7B8A82",
  border: "#E5E8E2",
  borderStrong: "#CBD3CA",

  // Semantic waste streams
  greenBin: "#15803D",
  greenBinBg: "#DCFCE7",
  blueBin: "#1D4ED8",
  blueBinBg: "#DBEAFE",
  redBin: "#B91C1C",
  redBinBg: "#FEE2E2",

  // Status & feedback
  amber: "#B45309",
  amberBg: "#FEF3C7",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  success: "#15803D",
  successBg: "#DCFCE7",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  hero: { fontSize: 28, fontWeight: "700" as const, letterSpacing: -0.5, lineHeight: 34 },
  h1: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.4, lineHeight: 30 },
  h2: { fontSize: 20, fontWeight: "700" as const, letterSpacing: -0.3, lineHeight: 26 },
  h3: { fontSize: 16, fontWeight: "600" as const, letterSpacing: -0.2, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: "400" as const, lineHeight: 22 },
  bodyMedium: { fontSize: 15, fontWeight: "500" as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: "400" as const, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 0.4, lineHeight: 16 },
  micro: { fontSize: 11, fontWeight: "600" as const, letterSpacing: 0.5, lineHeight: 14 },
} as const;

export const shadows = {
  card: {
    shadowColor: "#1B4332",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: "#1B4332",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
} as const;
