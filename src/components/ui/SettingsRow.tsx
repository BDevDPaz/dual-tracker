import React from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type RowTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";
type ValueTone = "default" | "primary" | "success" | "warning" | "danger" | "info";

interface SettingsRowProps {
  icon?: IconName;
  iconTone?: RowTone;
  title: string;
  subtitle?: string;
  value?: string;
  valueTone?: ValueTone;
  mono?: boolean;
  locked?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  chevron?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (next: boolean) => void;
  onPress?: () => void;
  rightSlot?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
}

/** Fila estándar con cápsula de icono, subtítulo, valor opcional y ranura derecha. */
export function SettingsRow({
  icon,
  iconTone = "neutral",
  title,
  subtitle,
  value,
  valueTone = "default",
  mono = false,
  locked = false,
  disabled = false,
  destructive = false,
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
  const resolvedIconTone = destructive && iconTone === "neutral" ? "danger" : iconTone;

  const iconBg =
    resolvedIconTone === "neutral"
      ? colors.surfaceElevated
      : colors.statusBg[resolvedIconTone];
  const iconColor =
    resolvedIconTone === "neutral"
      ? colors.text.secondary
      : resolvedIconTone === "primary"
        ? colors.goldText
        : colors.statusText[resolvedIconTone];

  const titleColor = destructive ? colors.statusText.danger : colors.text.primary;
  const valueColor =
    valueTone === "default"
      ? colors.text.secondary
      : valueTone === "primary"
        ? colors.goldText
        : colors.statusText[valueTone];

  const content = (
    <View style={[styles.row, disabled && styles.disabled]}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={ICON.md} color={iconColor} accessibilityElementsHidden />
        </View>
      ) : null}
      <View style={styles.body}>
        <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.text.secondary }]}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>
        {value ? (
          <Text style={[styles.value, { color: valueColor }, mono && styles.mono]}>
            {value}
          </Text>
        ) : null}
        {locked ? (
          <Ionicons name="lock-closed-outline" size={ICON.sm} color={colors.text.muted} accessibilityElementsHidden />
        ) : null}
        {rightSlot}
        {isSwitch ? (
          <Switch
            value={switchValue}
            disabled={disabled}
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
        disabled={disabled}
        accessibilityRole="switch"
        accessibilityState={{ checked: switchValue, disabled }}
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={() => {
          if (!disabled) onSwitchChange(!switchValue);
        }}
      >
        {content}
      </Pressable>
    );
  }

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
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
  disabled: {
    opacity: 0.45,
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
  mono: { ...FONT.micro, fontFamily: "monospace" },
});
