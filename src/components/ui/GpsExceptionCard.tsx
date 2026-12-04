import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import type { GpsAsyncState } from "../../core/contracts";
import { t, useLanguage } from "../../i18n";
import { formatTime } from "../../utils/dateUtils";
import { Button } from "./Button";
import { Card } from "./Card";
import type { GpsExceptionKind } from "./gpsException";

interface GpsExceptionCardProps {
  kind: GpsExceptionKind;
  gpsAsync?: GpsAsyncState | null;
  busy?: boolean;
  /** Acción de la derecha (oro): seguir, o confirmar llegada en no show. */
  onPrimary: () => void;
  /** Acción de la izquierda: guía, decidir la salida, o seguir en no show. */
  onSecondary: () => void;
}

const COPY: Record<GpsExceptionKind, { title: string; body: string; primary: string; secondary: string; tone: "warning" | "danger" }> = {
  signal_delay: {
    title: "gps.signalDelayTitle",
    body: "gps.signalDelayBody",
    primary: "cta.stayOperating",
    secondary: "gps.openGuidance",
    tone: "warning",
  },
  gps_async: {
    title: "gps.asyncTitle",
    body: "gps.asyncBody",
    primary: "cta.stayOperating",
    secondary: "gps.openGuidance",
    tone: "warning",
  },
  no_show: {
    title: "gps.noShowTitle",
    body: "gps.noShowBody",
    primary: "cta.confirmArrival",
    secondary: "cta.stayOperating",
    tone: "danger",
  },
  zone_exit: {
    title: "gps.zoneExitTitle",
    body: "gps.zoneExitBody",
    primary: "cta.stayOperating",
    secondary: "cta.confirmExit",
    tone: "warning",
  },
};

/** Una línea de explicación y dos acciones. No cierra la jornada. */
export function GpsExceptionCard({ kind, gpsAsync = null, busy = false, onPrimary, onSecondary }: GpsExceptionCardProps) {
  const { colors } = useTheme();
  useLanguage();
  const base = COPY[kind];
  const pendingAsync = kind === "gps_async" && gpsAsync ? gpsAsync : null;
  const accuracy =
    pendingAsync && pendingAsync.lastAccuracyM !== null
      ? ` (±${Math.round(pendingAsync.lastAccuracyM)} m)`
      : "";
  const titleText = pendingAsync ? t("gps.pendingSignalTitle") : t(base.title);
  const bodyText = pendingAsync
    ? t(
        pendingAsync.kind === "ARRIVAL_PENDING" ? "gps.pendingArrivalBody" : "gps.pendingExitBody",
        { time: formatTime(pendingAsync.sinceMs), accuracy },
      )
    : t(base.body);
  const primaryLabel = pendingAsync
    ? t(pendingAsync.kind === "ARRIVAL_PENDING" ? "cta.confirmArrival" : "cta.stayOperating")
    : t(base.primary);
  const secondaryLabel = pendingAsync
    ? t(pendingAsync.kind === "ARRIVAL_PENDING" ? "cta.stayOperating" : "cta.confirmExit")
    : t(base.secondary);
  const tone = base.tone === "danger" ? colors.statusBorder.danger : colors.statusBorder.warning;
  return (
    <Card testID={`gps-exception-${kind}`} style={{ borderColor: tone, borderWidth: TOKENS.layout.hairline }}>
      <Text style={[styles.title, { color: colors.text.primary }]}>{titleText}</Text>
      <Text style={[styles.body, { color: colors.text.secondary }]}>{bodyText}</Text>
      <View style={styles.row}>
        <Button label={secondaryLabel} variant="secondary" onPress={onSecondary} disabled={busy} style={styles.flex} />
        <Button label={primaryLabel} variant="primary" onPress={onPrimary} isLoading={busy} style={styles.flex} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...FONT.cardTitle, marginBottom: TOKENS.spacing.xs },
  body: { ...FONT.bodySmall, marginBottom: TOKENS.spacing.md },
  row: { flexDirection: "row", gap: TOKENS.spacing.sm },
  flex: { flex: 1 },
});
