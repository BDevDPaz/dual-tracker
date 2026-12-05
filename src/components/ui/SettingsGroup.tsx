import React from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";

interface SettingsGroupProps {
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  collapsible?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

/** Contenedor agrupado con superficie limpia, cabecera opcional y divisores internos. */
export function SettingsGroup({
  title,
  subtitle,
  headerRight,
  footer,
  collapsible = false,
  expanded = true,
  onToggle,
  children,
  style,
  testID,
}: SettingsGroupProps) {
  const { colors } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);

  const header = title ? (
    <View style={styles.headerText}>
      <Text style={[styles.title, { color: colors.text.secondary }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.text.muted }]}>{subtitle}</Text> : null}
    </View>
  ) : null;

  return (
    <View style={[styles.wrap, style]} testID={testID}>
      {collapsible && title ? (
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.headerRow}
        >
          {header}
          <View style={styles.headerActions}>
            {headerRight}
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              size={ICON.md}
              color={colors.text.muted}
            />
          </View>
        </Pressable>
      ) : header || headerRight ? (
        <View style={styles.staticHeaderRow}>
          <View style={styles.headerGrow}>{header}</View>
          {headerRight}
        </View>
      ) : null}
      {expanded ? (
        <>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {items.map((child, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 ? <View style={[styles.divider, { backgroundColor: colors.divider }]} /> : null}
                {child}
              </React.Fragment>
            ))}
          </View>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: TOKENS.spacing.xs },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: TOKENS.layout.minTouchTarget,
    paddingHorizontal: TOKENS.spacing.xxs,
  },
  staticHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: TOKENS.spacing.sm,
  },
  headerGrow: { flex: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.xs },
  headerText: { gap: TOKENS.spacing.xxs, paddingHorizontal: TOKENS.spacing.xxs },
  title: { ...FONT.label },
  subtitle: { ...FONT.caption },
  card: {
    borderRadius: TOKENS.radius.lg,
    borderWidth: TOKENS.layout.hairline,
    overflow: "hidden",
  },
  divider: {
    height: TOKENS.layout.hairline,
    marginHorizontal: TOKENS.spacing.md,
  },
  footer: {
    paddingHorizontal: TOKENS.spacing.xxs,
  },
});
