import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { FONT, THEME_PREVIEW, TOKENS, font, type ThemePreference } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { useToastOptional } from "../../context/ToastContext";
import { useWorkTracker } from "../../core/hooks";
import { t, useLanguage } from "../../i18n";
import { haptics, useMotionPreference } from "../ui/motion";

const OPTIONS: { id: ThemePreference; labelKey: "onboarding.themeSystem" | "onboarding.themeDark" | "onboarding.themeLight" }[] = [
  { id: "light", labelKey: "onboarding.themeLight" },
  { id: "dark", labelKey: "onboarding.themeDark" },
  { id: "system", labelKey: "onboarding.themeSystem" },
];

function ThemePreviewCard({ id }: { id: ThemePreference }) {
  if (id === "system") {
    return (
      <View style={[styles.previewWin, { borderColor: THEME_PREVIEW.light.border, backgroundColor: THEME_PREVIEW.light.bg }]}>
        <View style={[styles.splitRight, { backgroundColor: THEME_PREVIEW.dark.bg }]} />
        <View style={[styles.bar, styles.barAccent, { backgroundColor: THEME_PREVIEW.light.accent }]} />
        <View style={[styles.bar, { backgroundColor: THEME_PREVIEW.light.bar }]} />
        <View style={[styles.bar, styles.barShort, { backgroundColor: THEME_PREVIEW.dark.bar }]} />
      </View>
    );
  }
  const p = id === "light" ? THEME_PREVIEW.light : THEME_PREVIEW.dark;
  return (
    <View style={[styles.previewWin, { backgroundColor: p.bg, borderColor: p.border }]}>
      <View style={[styles.bar, styles.barAccent, { backgroundColor: p.accent }]} />
      <View style={[styles.bar, { backgroundColor: p.bar }]} />
      <View style={[styles.bar, styles.barShort, { backgroundColor: p.bar }]} />
    </View>
  );
}

/** Selector visual de tema con miniaturas (Claro | Oscuro | Sistema). */
export function ThemeSwitch() {
  useLanguage();
  const { preference, colors } = useTheme();
  const toast = useToastOptional();
  const reduceMotion = useMotionPreference();
  const { emit } = useWorkTracker();

  const onTheme = async (next: ThemePreference) => {
    if (next === preference) return;
    haptics.impact(Haptics.ImpactFeedbackStyle.Light, reduceMotion);
    const res = await emit({ type: "SAVE_SETTINGS", patch: { profile: { theme: next } } });
    if (!res.ok) toast?.showToast(t("common.actionFailed"), "error", undefined, (lang) => ({ title: t("common.actionFailed", {}, lang) }));
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.text.secondary }]}>{t("onboarding.theme")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t("onboarding.theme")}>
        {OPTIONS.map((option) => {
          const selected = preference === option.id;
          return (
            <Pressable
              key={option.id}
              testID={`theme-${option.id}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={t(option.labelKey)}
              onPress={() => void onTheme(option.id)}
              style={[
                styles.card,
                {
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.statusBg.primary : colors.surfaceElevated,
                },
              ]}
            >
              <ThemePreviewCard id={option.id} />
              <Text
                numberOfLines={1}
                style={[
                  styles.name,
                  { color: selected ? colors.goldText : colors.text.primary },
                ]}
              >
                {t(option.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: TOKENS.spacing.xs },
  label: { ...FONT.label },
  row: { flexDirection: "row", gap: TOKENS.spacing.sm },
  card: {
    flex: 1,
    minHeight: TOKENS.layout.minTouchTarget,
    borderRadius: TOKENS.radius.md,
    borderWidth: 1.5,
    padding: TOKENS.spacing.xs,
    gap: TOKENS.spacing.xs,
  },
  previewWin: {
    height: 52,
    borderRadius: TOKENS.radius.sm,
    borderWidth: TOKENS.layout.hairline,
    padding: TOKENS.spacing.xs,
    gap: TOKENS.spacing.xxs,
    overflow: "hidden",
  },
  splitRight: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "50%",
  },
  bar: {
    height: 6,
    borderRadius: TOKENS.radius.round,
    width: "85%",
  },
  barAccent: {
    width: "55%",
  },
  barShort: {
    width: "65%",
  },
  name: {
    ...FONT.caption,
    ...font("600"),
    textAlign: "center",
  },
});
