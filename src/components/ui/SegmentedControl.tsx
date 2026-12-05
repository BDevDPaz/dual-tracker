import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { haptics, useMotionPreference } from "./motion";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  testID?: string;
}

interface SegmentedControlProps<T extends string> {
  label?: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
  scrollable?: boolean;
  testID?: string;
}

/** Selector segmentado exclusivo con objetivo táctil de 48 dp y modo desplazable opcional. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  scrollable = false,
  testID,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const reduceMotion = useMotionPreference();

  const segments = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        testID={option.testID}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityState={{ selected, disabled }}
        accessibilityLabel={option.label}
        onPress={() => {
          if (disabled || selected) return;
          haptics.impact(Haptics.ImpactFeedbackStyle.Light, reduceMotion);
          onChange(option.value);
        }}
        style={[
          scrollable ? styles.segmentScroll : styles.segment,
          selected && {
            backgroundColor: colors.primary,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.optionText,
            { color: selected ? colors.onPrimary : colors.text.secondary },
            selected && styles.optionTextSelected,
          ]}
        >
          {option.label}
        </Text>
      </Pressable>
    );
  });

  return (
    <View style={styles.wrap} testID={testID}>
      {label ? <Text style={[styles.label, { color: colors.text.secondary }]}>{label}</Text> : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[
          styles.track,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        {scrollable ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {segments}
          </ScrollView>
        ) : (
          segments
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: TOKENS.spacing.xs },
  label: { ...FONT.label },
  track: {
    flexDirection: "row",
    padding: TOKENS.spacing.xxs,
    borderRadius: TOKENS.radius.md,
    borderWidth: TOKENS.layout.hairline,
    gap: TOKENS.spacing.xxs,
  },
  scrollContent: {
    flexDirection: "row",
    gap: TOKENS.spacing.xxs,
  },
  segment: {
    flex: 1,
    minHeight: TOKENS.layout.minTouchTarget - TOKENS.spacing.xs,
    borderRadius: TOKENS.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: TOKENS.spacing.sm,
  },
  segmentScroll: {
    minHeight: TOKENS.layout.minTouchTarget - TOKENS.spacing.xs,
    borderRadius: TOKENS.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: TOKENS.spacing.md,
  },
  optionText: { ...FONT.caption, textAlign: "center" },
  optionTextSelected: { ...FONT.label },
});
