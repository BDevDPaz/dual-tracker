import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { haptics, useMotionPreference } from "./motion";

interface StepperRowProps {
  title: string;
  subtitle?: string;
  valueLabel: string;
  canDecrement: boolean;
  canIncrement: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementLabel?: string;
  incrementLabel?: string;
  testID?: string;
}

/** Control numérico con botones − / + de 48 dp para ajustes acotados en móvil. */
export function StepperRow({
  title,
  subtitle,
  valueLabel,
  canDecrement,
  canIncrement,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  testID,
}: StepperRowProps) {
  const { colors } = useTheme();
  const reduceMotion = useMotionPreference();

  const press = (cb: () => void) => {
    haptics.impact(Haptics.ImpactFeedbackStyle.Light, reduceMotion);
    cb();
  };

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.text.secondary }]}>{subtitle}</Text> : null}
      </View>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={decrementLabel ?? `${title} -`}
          accessibilityState={{ disabled: !canDecrement }}
          disabled={!canDecrement}
          onPress={() => press(onDecrement)}
          style={[
            styles.btn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              opacity: canDecrement ? 1 : 0.4,
            },
          ]}
        >
          <Ionicons name="remove" size={ICON.sm} color={colors.text.primary} />
        </Pressable>
        <Text style={[styles.value, { color: colors.text.primary }]}>{valueLabel}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={incrementLabel ?? `${title} +`}
          accessibilityState={{ disabled: !canIncrement }}
          disabled={!canIncrement}
          onPress={() => press(onIncrement)}
          style={[
            styles.btn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              opacity: canIncrement ? 1 : 0.4,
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
  body: { flex: 1, gap: TOKENS.spacing.xxs },
  title: { ...FONT.bodySmall, fontWeight: "500" },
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
