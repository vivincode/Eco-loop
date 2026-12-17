import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  testID,
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const variantContainer: Record<ButtonVariant, ViewStyle> = {
    primary: {
      backgroundColor: colors.forest,
      borderColor: colors.forest,
      borderWidth: 1,
    },
    secondary: {
      backgroundColor: colors.mintSoft,
      borderColor: colors.mintSoft,
      borderWidth: 1,
    },
    outline: {
      backgroundColor: colors.surface,
      borderColor: colors.borderStrong,
      borderWidth: 1,
    },
    ghost: {
      backgroundColor: "transparent",
      borderColor: "transparent",
      borderWidth: 1,
    },
    danger: {
      backgroundColor: colors.danger,
      borderColor: colors.danger,
      borderWidth: 1,
    },
  };

  const variantText: Record<ButtonVariant, string> = {
    primary: colors.surface,
    secondary: colors.forest,
    outline: colors.forest,
    ghost: colors.forest,
    danger: colors.surface,
  };

  const sizeStyles: Record<ButtonSize, ViewStyle> = {
    sm: { minHeight: 38, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    md: { minHeight: 48, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
    lg: { minHeight: 54, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  };

  const textColor = variantText[variant];

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      android_ripple={{
        color:
          variant === "primary" || variant === "danger"
            ? "rgba(255,255,255,0.2)"
            : "rgba(27,67,50,0.12)",
      }}
      style={({ pressed }) => [
        styles.base,
        variantContainer[variant],
        sizeStyles[size],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon ? <View style={styles.iconLeft}>{leftIcon}</View> : null}
          <Text
            style={[
              styles.label,
              size === "sm" ? styles.labelSm : styles.labelMd,
              { color: textColor },
              textStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {rightIcon ? <View style={styles.iconRight}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  fullWidth: {
    width: "100%",
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.88,
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
  label: {
    ...typography.bodyMedium,
    fontWeight: "600",
    textAlign: "center",
  },
  labelSm: {
    fontSize: 13,
    lineHeight: 18,
  },
  labelMd: {
    fontSize: 15,
    lineHeight: 20,
  },
});
