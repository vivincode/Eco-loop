import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, radius, spacing, typography } from "@/theme/tokens";
import { WasteCategoryCode } from "@/types/domain";

export type BadgeVariant =
  | "forest"
  | "mint"
  | "green"
  | "blue"
  | "red"
  | "amber"
  | "neutral";

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const BADGE_COLORS: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  forest: { bg: colors.forest, text: colors.surface, border: colors.forest },
  mint: { bg: colors.mintSoft, text: colors.forest, border: colors.mintSoft },
  green: { bg: colors.greenBinBg, text: colors.greenBin, border: colors.greenBinBg },
  blue: { bg: colors.blueBinBg, text: colors.blueBin, border: colors.blueBinBg },
  red: { bg: colors.redBinBg, text: colors.redBin, border: colors.redBinBg },
  amber: { bg: colors.amberBg, text: colors.amber, border: colors.amberBg },
  neutral: { bg: colors.surfaceMuted, text: colors.mutedText, border: colors.border },
};

export function Badge({ label, variant = "neutral", icon, style }: BadgeProps) {
  const palette = BADGE_COLORS[variant];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const WASTE_STREAM_MAP: Record<
  WasteCategoryCode,
  { label: string; variant: BadgeVariant }
> = {
  GREEN: { label: "GREEN • Organic / Compost", variant: "green" },
  BLUE: { label: "BLUE • Dry Recyclable", variant: "blue" },
  RED: { label: "RED • Hazardous / Special", variant: "red" },
};

export function WasteStreamBadge({
  category,
  compact = false,
  style,
}: {
  category: WasteCategoryCode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const info = WASTE_STREAM_MAP[category] ?? {
    label: category,
    variant: "neutral" as BadgeVariant,
  };
  return (
    <Badge
      label={compact ? category : info.label}
      variant={info.variant}
      style={style}
    />
  );
}

export function StatusBadge({
  status,
  style,
}: {
  status: string;
  style?: StyleProp<ViewStyle>;
}) {
  const normalized = status.toUpperCase();
  let variant: BadgeVariant = "neutral";
  if (
    normalized === "AVAILABLE" ||
    normalized === "COMPLETED" ||
    normalized === "OPEN" ||
    normalized === "ACCEPTED" ||
    normalized === "ISSUED" ||
    normalized === "FULFILLED"
  ) {
    variant = "green";
  } else if (
    normalized === "CLAIMED" ||
    normalized === "RESERVED" ||
    normalized === "PICKUP_SCHEDULED" ||
    normalized === "HANDED_OVER" ||
    normalized === "MATCHED" ||
    normalized === "PENDING"
  ) {
    variant = "blue";
  } else if (normalized === "DISPUTED" || normalized === "EXPIRED") {
    variant = "amber";
  } else if (normalized === "CANCELLED" || normalized === "DISMISSED") {
    variant = "red";
  }

  return (
    <Badge
      label={normalized.replace(/_/g, " ")}
      variant={variant}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  icon: {
    marginRight: spacing.xs,
  },
  text: {
    ...typography.micro,
    fontWeight: "700",
  },
});
