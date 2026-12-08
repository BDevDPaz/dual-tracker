import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TOKENS, FONT, ICON, font } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { t, useLanguage } from "../../i18n";
import { Button } from "../ui/Button";

/** Fila de sensor de system/health.tsx: cápsula de estado, impacto en integridad y CTA Reparar. */
interface Props {
  label: string;
  value: string;
  ok: boolean;
  blocksValid: boolean;
  busy?: boolean;
  onRepair?: () => void;
  /** Misma guía que el alta (segundo plano, avisos, batería). No sustituye al impacto. */
  guidance?: React.ReactNode;
}

export function HealthRow({ label, value, ok, blocksValid, busy = false, onRepair, guidance }: Props) {
  useLanguage();
  const { colors } = useTheme();
  const color = ok ? colors.statusText.success : colors.statusText.warning;
  const iconBg = ok ? colors.statusBg.success : colors.statusBg.warning;
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
          <Ionicons
            name={ok ? "checkmark-circle-outline" : "warning-outline"}
            size={ICON.md}
            color={color}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </View>
        <View style={styles.texts}>
          <Text style={[styles.label, { color: colors.text.primary }]}>{label}</Text>
          <Text style={[styles.value, { color }]}>{value}</Text>
          <Text style={[styles.impact, { color: blocksValid ? colors.statusText.warning : colors.text.muted }]}>
            {blocksValid ? t("health.impactBlocking") : t("health.impactWarning")}
          </Text>
          {!ok && blocksValid ? <Text style={[styles.impact, { color: colors.statusText.warning }]}>{t("health.impactNoValid")}</Text> : null}
        </View>
        {!ok && onRepair ? <Button label={t("health.repair")} size="sm" variant="secondary" disabled={busy} onPress={onRepair} /> : null}
      </View>
      {guidance ? <View style={styles.guidance}>{guidance}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: TOKENS.spacing.md, paddingVertical: TOKENS.spacing.sm + 2, gap: TOKENS.spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.sm + 4 },
  iconWrap: { width: 34, height: 34, borderRadius: TOKENS.radius.sm + 2, alignItems: "center", justifyContent: "center" },
  guidance: { gap: TOKENS.spacing.sm },
  texts: { flex: 1 },
  label: { ...FONT.bodySmall, ...font("500") },
  value: { ...FONT.caption, marginTop: TOKENS.spacing.xxs },
  impact: { ...FONT.caption, marginTop: TOKENS.spacing.xxs },
});
