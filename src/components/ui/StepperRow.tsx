import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS, font } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { haptics, useMotionPreference } from "./motion";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface StepperRowProps {
  icon?: IconName;
  title: string;
  subtitle?: string;
  valueLabel: string;
  canDecrement: boolean;
  canIncrement: boolean;
  disabled?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementLabel?: string;
  incrementLabel?: string;
  testID?: string;
}

/** Control numérico con botones − / + con hitSlop táctil de 48 dp para ajustes acotados en móvil. */
export function StepperRow({
  icon,
  title,
  subtitle,
  valueLabel,
  canDecrement,
  canIncrement,
  disabled = false,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  testID,
}: StepperRowProps) {
  const { colors } = useTheme();
  const reduceMotion = useMotionPreference();
  const decAllowed = !disabled && canDecrement;
  const incAllowed = !disabled && canIncrement;

  const press = (cb: () => void) => {
    haptics.impact(Haptics.ImpactFeedbackStyle.Light, reduceMotion);
    cb();
  };

  return (
    <View style={[styles.row, disabled && styles.disabled]} testID={testID}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: colors.surfaceElevated }]}>
          <Ionicons name={icon} size={ICON.md} color={colors.text.secondary} accessibilityElementsHidden />
        </View>
      ) : null}
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.text.secondary }]}>{subtitle}</Text> : null}
      </View>
      <View style={styles.controls}>
        <Pressable
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={decrementLabel ?? `${title} -`}
          accessibilityState={{ disabled: !decAllowed }}
          disabled={!decAllowed}
          onPress={() => press(onDecrement)}
          style={[
            styles.btn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              opacity: decAllowed ? 1 : 0.4,
            },
          ]}
        >
          <Ionicons name="remove" size={ICON.sm} color={colors.text.primary} />
        </Pressable>
        <Text style={[styles.value, { color: colors.text.primary }]}>{valueLabel}</Text>
        <Pressable
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={incrementLabel ?? `${title} +`}
          accessibilityState={{ disabled: !incAllowed }}
          disabled={!incAllowed}
          onPress={() => press(onIncrement)}
          style={[
            styles.btn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              opacity: incAllowed ? 1 : 0.4,
            },
          ]}
        >
          <Ionicons name="add" size={ICON.sm} color={colors.text.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: TOKENS.layout.minTouchTarget,
    paddingHorizontal: TOKENS.spacing.md,
    paddingVertical: TOKENS.spacing.sm + 2,
    gap: TOKENS.spacing.sm,
  },
  disabled: { opacity: 0.45 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: TOKENS.radius.sm + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: TOKENS.spacing.xxs },
  title: { ...FONT.bodySmall, ...font("500") },
  subtitle: { ...FONT.caption },
  controls: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.xs },
  btn: {
    width: 36,
    height: 36,
    borderRadius: TOKENS.radius.round,
    borderWidth: TOKENS.layout.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    ...FONT.caption,
    ...FONT.tabularNums,
    minWidth: 64,
    textAlign: "center",
  },
});
