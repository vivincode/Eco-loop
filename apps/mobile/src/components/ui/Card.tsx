import React from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

export type CardVariant = "default" | "elevated" | "muted" | "mint";

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  padded?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({
  children,
  variant = "default",
  padded = true,
  onPress,
  style,
  testID,
}: CardProps) {
  const variantStyles: Record<CardVariant, ViewStyle> = {
    default: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      ...shadows.card,
    },
    elevated: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      ...shadows.elevated,
    },
    muted: {
      backgroundColor: colors.surfaceMuted,
      borderColor: colors.border,
      borderWidth: 1,
    },
    mint: {
      backgroundColor: colors.mintTint,
      borderColor: colors.mintSoft,
      borderWidth: 1,
    },
  };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        android_ripple={{ color: "rgba(27,67,50,0.08)" }}
        style={({ pressed }) => [
          styles.base,
          variantStyles[variant],
          padded && styles.padded,
          pressed && styles.pressed,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.base,
        variantStyles[variant],
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  padded: {
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.92,
  },
});
