import React from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface SettingsRowProps {
  icon?: IconName;
  iconTone?: "neutral" | "primary" | "success" | "warning" | "danger" | "info";
  title: string;
  subtitle?: string;
  value?: string;
  locked?: boolean;
  chevron?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (next: boolean) => void;
  onPress?: () => void;
  rightSlot?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
}

/** Fila estándar de Ajustes con cápsula de icono, subtítulo y ranura derecha. */
export function SettingsRow({
  icon,
  iconTone = "neutral",
  title,
  subtitle,
  value,
  locked = false,
  chevron = false,
  switchValue,
  onSwitchChange,
  onPress,
  rightSlot,
  testID,
  accessibilityLabel,
}: SettingsRowProps) {
  const { colors } = useTheme();
  const isSwitch = typeof switchValue === "boolean" && typeof onSwitchChange === "function";

  const iconBg =
    iconTone === "neutral"
      ? colors.surfaceElevated
      : colors.statusBg[iconTone];
  const iconColor =
    iconTone === "neutral"
      ? colors.text.secondary
      : iconTone === "primary"
        ? colors.goldText
        : colors.statusText[iconTone];

  const content = (
    <View style={styles.row}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={ICON.md} color={iconColor} accessibilityElementsHidden />
        </View>
      ) : null}
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.text.secondary }]}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>
        {value ? <Text style={[styles.value, { color: colors.text.secondary }]}>{value}</Text> : null}
        {locked ? (
          <Ionicons name="lock-closed-outline" size={ICON.sm} color={colors.text.muted} accessibilityElementsHidden />
        ) : null}
        {rightSlot}
        {isSwitch ? (
          <Switch
            value={switchValue}
            onValueChange={onSwitchChange}
            trackColor={{ false: colors.surfaceElevated, true: colors.primary }}
            thumbColor={switchValue ? colors.onPrimary : colors.text.secondary}
          />
        ) : null}
        {chevron ? (
          <Ionicons name="chevron-forward" size={ICON.md} color={colors.text.muted} accessibilityElementsHidden />
        ) : null}
      </View>
    </View>
  );

  if (isSwitch) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="switch"
        accessibilityState={{ checked: switchValue }}
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={() => onSwitchChange(!switchValue)}
      >
        {content}
      </Pressable>
    );
  }

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={onPress}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View testID={testID} accessible accessibilityLabel={accessibilityLabel ?? (value ? `${title}: ${value}` : title)}>
      {content}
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
    gap: TOKENS.spacing.sm + 4,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: TOKENS.radius.sm + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    gap: TOKENS.spacing.xxs,
  },
  title: { ...FONT.bodySmall, fontWeight: "500" },
  subtitle: { ...FONT.caption },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: TOKENS.spacing.xs,
  },
  value: { ...FONT.caption, ...FONT.tabularNums },
});
