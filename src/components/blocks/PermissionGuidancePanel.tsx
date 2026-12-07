import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { FONT, TOKENS, font } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { Button } from "../ui/Button";

interface Props {
  body: string;
  steps: string[];
  extras?: string[];
  actionLabel?: string;
  accessibilityLabel: string;
  onAction?: () => void;
  disabled?: boolean;
}

/** Pasos compartidos por onboarding, Salud y Soporte. El botón abre el ajuste nativo. */
export function PermissionGuidancePanel({
  body,
  steps,
  extras = [],
  actionLabel,
  accessibilityLabel,
  onAction,
  disabled = false,
}: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.body, { color: colors.text.secondary }]}>{body}</Text>
      {steps.map((step, index) => (
        <View key={`${index}-${step}`} style={styles.stepRow}>
          <View style={[styles.badge, { backgroundColor: colors.statusBg.primary }]}>
            <Text style={[styles.badgeText, { color: colors.goldText }]}>{index + 1}</Text>
          </View>
          <Text style={[styles.step, { color: colors.text.secondary }]}>{step}</Text>
        </View>
      ))}
      {extras.map((extra) => (
        <Text key={extra} style={[styles.body, { color: colors.text.secondary }]}>
          {extra}
        </Text>
      ))}
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          accessibilityLabel={accessibilityLabel}
          iconName="settings-outline"
          variant="secondary"
          size="sm"
          onPress={onAction}
          disabled={disabled}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: TOKENS.spacing.sm },
  body: { ...FONT.caption },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: TOKENS.spacing.sm },
  badge: {
    width: 20,
    height: 20,
    borderRadius: TOKENS.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: TOKENS.layout.hairline,
  },
  badgeText: { ...FONT.micro, ...font("600") },
  step: { ...FONT.caption, flex: 1 },
});
