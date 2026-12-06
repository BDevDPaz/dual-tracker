/**
 * Hero y resumen del día comparten un reloj. El resto de Hoy no se
 * vuelve a pintar cada segundo.
 */
import React from "react";
import { Text, StyleSheet, View } from "react-native";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { useClock, useWorkTracker } from "../../core/hooks";
import {
  describeSystemHealth,
  formatHundredths,
  minutesToHundredths,
  selectActiveElapsedMs,
  selectActiveSession,
  selectLunchElapsedMs,
  selectSystemHealth,
  selectTodaySummary,
  type SessionStateUI,
} from "../../core/selectors";
import { t, useLanguage } from "../../i18n";
import { formatCurrency, formatDuration, formatTime, formatUiDecimal } from "../../utils/dateUtils";
import { DailySummaryBlock } from "./DailySummaryBlock";
import { OperationalHeroCard } from "./OperationalHeroCard";

const BEFORE_ARRIVAL = new Set(["NO_INICIADA", "ESPERANDO"]);

interface LiveShiftPanelProps {
  ui: SessionStateUI;
  destination: string | null;
  onDestinationPress?: () => void;
  uncertified: boolean;
  nextAction?: string | null;
  busy?: boolean;
  pinPrimary?: boolean;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  counter?: string | null;
  /** Resumen visible junto al hero, con las mismas cifras. */
  showSummary?: boolean;
}

export function LiveShiftPanel({
  ui,
  destination,
  onDestinationPress,
  uncertified,
  nextAction,
  busy,
  pinPrimary,
  onPrimaryAction,
  onSecondaryAction,
  counter,
  showSummary = true,
}: LiveShiftPanelProps) {
  const nowMs = useClock(1000);
  const { state } = useWorkTracker();
  const { colors } = useTheme();
  const language = useLanguage();
  const summary = selectTodaySummary(state, nowMs);
  const arrived = !BEFORE_ARRIVAL.has(ui.state);
  const earnings = arrived ? formatCurrency(summary.grossEstimate) : "";
  const hours = `${formatHundredths(minutesToHundredths(summary.netMinutes))} ${t("common.hours")}`;
  const active = selectActiveSession(state);
  const cancelled = (active?.transitSegments ?? []).filter((seg) => seg.cancelled);
  const gpsAsync = active?.bookkeeping.gpsAsync ?? null;
  const gpsAsyncAccuracy =
    gpsAsync && gpsAsync.lastAccuracyM !== null ? ` · ±${Math.round(gpsAsync.lastAccuracyM)} m` : "";

  // P6: progreso diario con clamp 0–1. Target desde settings.company si existe, 480 si no.
  const dailyTargetMinutes =
    (state as { settings?: { company?: { dailyTargetMinutes?: number } } }).settings?.company?.dailyTargetMinutes ?? 480;
  const fraction = Math.min(1, Math.max(0, summary.netMinutes / dailyTargetMinutes));
  const rawProgressLabel = `${hours} / ${formatHundredths(minutesToHundredths(dailyTargetMinutes))} ${t("common.hours")}`;
  const progress = {
    fraction,
    label: formatUiDecimal(rawProgressLabel, language),
  };

  // P3: salud del sistema. Label desde traceMode, status desde describeSystemHealth.
  const health = selectSystemHealth(state);
  const healthDesc = describeSystemHealth(health);
  const hasLocationTracking = health.traceMode === "RASTRO_ACTIVO" || health.traceMode === "SOLO_GEOCERCA";
  const systemHealth = {
    label:
      health.traceMode === "RASTRO_ACTIVO"
        ? t("today.traceActive")
        : health.traceMode === "SOLO_GEOCERCA"
          ? t("today.geofenceOnly")
          : t("today.noLocation"),
    status: hasLocationTracking ? healthDesc.status : "UNCHECKED",
  };
  const startedLabel = active
    ? active.actualStartAtMs != null
      ? t("today.arrivedAt", { time: formatTime(active.actualStartAtMs) })
      : t("today.startedAt", { time: formatTime(active.declaredStartAtMs) })
    : null;
  const pauseElapsed =
    ui.state === "PAUSADA"
      ? t("today.pauseElapsed", { time: formatDuration(selectLunchElapsedMs(state, nowMs)) })
      : null;

  return (
    <View style={styles.stack} testID="live-shift">
      <OperationalHeroCard
        ui={ui}
        destination={destination}
        onDestinationPress={onDestinationPress}
        timeString={formatDuration(selectActiveElapsedMs(state, nowMs))}
        earnings={earnings}
        showEarnings={arrived && ui.showTimer}
        uncertified={uncertified}
        nextAction={nextAction}
        busy={busy}
        pinPrimary={pinPrimary}
        counter={counter}
        onPrimaryAction={onPrimaryAction}
        onSecondaryAction={onSecondaryAction}
        progress={progress}
        systemHealth={systemHealth}
        pauseElapsed={pauseElapsed}
        startedLabel={startedLabel}
      />
      {gpsAsync ? (
        <View
          style={[styles.transitCard, { backgroundColor: colors.surface, borderColor: colors.statusBorder.warning }]}
          testID="gps-async-badge"
        >
          <Text style={[styles.transit, { color: colors.text.secondary }]}>
            {t(gpsAsync.kind === "ARRIVAL_PENDING" ? "gps.pendingBadgeArrival" : "gps.pendingBadgeExit", {
              time: formatTime(gpsAsync.sinceMs),
              accuracy: gpsAsyncAccuracy,
            })}
          </Text>
        </View>
      ) : null}
      {showSummary ? (
        <DailySummaryBlock hours={hours} earnings={arrived ? formatCurrency(summary.grossEstimate) : "—"} />
      ) : null}
      {cancelled.map((seg) => (
        <View
          key={seg.id}
          style={[styles.transitCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          testID="transit-cancelled"
        >
          <Text style={[styles.transit, { color: colors.text.secondary }]}>
            {t("today.transitCancelled")}
            {seg.endAtMs != null ? ` · ${formatTime(seg.endAtMs)}` : ""}
            {seg.cancelNote?.trim() ? ` · ${seg.cancelNote.trim()}` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: TOKENS.spacing.md },
  transitCard: {
    borderWidth: TOKENS.layout.hairline,
    borderRadius: TOKENS.radius.md,
    paddingHorizontal: TOKENS.spacing.md,
    paddingVertical: TOKENS.spacing.sm,
  },
  transit: { ...FONT.bodySmall },
});
