/**
 * system/health.tsx — Salud operativa (Producto §5.15). NUEVO.
 * Sensores: locationForeground, locationBackground, notifications,
 * foregroundService, batteryOptimization, clockDrift, isMonitoring,
 * lastSpatialFactAt, networkTime y ubicación simulada. Cada fila: estado, impacto ("sin esto no
 * hay VALIDADA") y CTA Reparar hacia el ajuste nativo cuando existe.
 * Intenciones: REQUEST_PERMISSION, OPEN_OS_SETTINGS.
 */
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as Device from "expo-device";
import { HealthRow, PermissionGuidancePanel, ScreenStatusBanner } from "../../src/components/blocks";
import { ScreenTips } from "../../src/components/support/ScreenTips";
import { Button, Card, Input, SAFE_EDGES, ScreenScroll, Section } from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { PIN_MIN_LENGTH } from "../../src/constants/security";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import type { DeviceIntegritySnapshot, HealthSensor, PermissionKey, PermissionState, ViewIntent } from "../../src/core/contracts";
import { foregroundLocationHealth, readingLooksOk, sensorBlocksValid } from "../../src/core/healthPolicy";
import { SERVICE_COMPONENTS } from "../../src/core/contracts";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useQuery, useWorkTracker } from "../../src/core/hooks";
import { selectActiveSession, selectAdmin, selectCryptoHealth, selectHealth, selectLedgerHealth, selectReviewSessions, selectSystemHealth } from "../../src/core/selectors";
import { t, tHealthValue , useLanguage } from "../../src/i18n";
import { tReviewReason } from "../../src/i18n/labels";
import { formatDateTime, formatTime } from "../../src/utils/dateUtils";
import { androidApiLevel, guidanceForHealthSensor, isSamsungManufacturer } from "../../src/utils/permissionGuidance";

interface Row {
  sensor: HealthSensor;
  value: string;
  ok: boolean;
  blocksValid: boolean;
  repair?: ViewIntent;
}

function deviceValue(device: DeviceIntegritySnapshot | null): string {
  if (!device || device.checkedAtMs === null) return t("health.device.unavailable");
  const parts: string[] = [];
  if (device.rooted) parts.push(t("health.device.rooted"));
  if (device.emulator) parts.push(t("health.device.emulator"));
  if (device.developerOptionsEnabled) parts.push(t("health.device.developer"));
  return parts.length ? parts.join(" · ") : t("health.device.clear");
}

export default function HealthScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, emit, queries } = useWorkTracker();
  const { refreshControl } = usePullToRefresh({ safeArea: "edge" });
  useAutoRefresh();
  const h = selectHealth(state);
  const sys = selectSystemHealth(state);
  const hasOpenSession = !!selectActiveSession(state);
  const ledger = selectLedgerHealth(state);
  const crypto = selectCryptoHealth(state);
  const nowMs = useClock(60_000);
  // Copia de seguridad: Salud solo muestra el estado; crear y restaurar viven en Ajustes.
  const backup = useQuery(() => queries.backupStatus(), [], ["settings"]);
  const lastBackup = backup.data?.lastCreatedAtMs ?? null;
  const admin = selectAdmin(state);
  const [pin, setPin] = useState("");
  const [diagExpanded, setDiagExpanded] = useState(false);
  const { busy, run } = useBusyAction();
  const acknowledge = () =>
    run(async () => {
      if (!ledger.broken) return;
      const incident = ledger.broken;
      const res = await emit({ type: "ACKNOWLEDGE_LEDGER_BREAK", pin, incident });
      if (res.ok) setPin("");
      return res;
    });
  const pinChain = useFormFocusChain(FORM_FIELDS.healthPin, {
    canSubmit: pin.length >= PIN_MIN_LENGTH && !busy,
    onSubmit: () => void acknowledge(),
  });

  const permRepair = (key: PermissionKey, s: PermissionState, target: "LOCATION" | "NOTIFICATIONS"): ViewIntent =>
    s === "blocked" || s === "denied" ? { type: "OPEN_OS_SETTINGS", target } : { type: "REQUEST_PERMISSION", permission: key };

  const diagReason = (code: string | null): string => {
    if (!code) return "";
    const key = `health.diag.reasons.${code}`;
    const label = t(key);
    return label === key ? code : label;
  };
  const diag = [...h.geofenceDiag].reverse();

  const reviews = selectReviewSessions(state);
  const foreground = foregroundLocationHealth(h);
  const locationValue = h.locationServicesEnabled === false ? t("health.locationServicesOff") : foreground.approximate ? t("health.approximateValue") : t(`permission.${h.locationForeground}`);
  const rows: Row[] = [
    {
      sensor: "locationForeground",
      value: locationValue,
      ok: foreground.ok,
      blocksValid: foreground.blocksValid,
      repair:
        h.locationServicesEnabled === false
          ? { type: "OPEN_OS_SETTINGS", target: "LOCATION_SOURCE" }
          : foreground.approximate
            ? { type: "OPEN_OS_SETTINGS", target: "LOCATION" }
            : permRepair("locationForeground", h.locationForeground, "LOCATION"),
    },
    { sensor: "locationBackground", value: t(`permission.${h.locationBackground}`), ok: h.locationBackground === "granted", blocksValid: sensorBlocksValid("locationBackground"), repair: permRepair("locationBackground", h.locationBackground, "LOCATION") },
    { sensor: "notifications", value: t(`permission.${h.notifications}`), ok: h.notifications === "granted", blocksValid: sensorBlocksValid("notifications"), repair: permRepair("notifications", h.notifications, "NOTIFICATIONS") },
    { sensor: "foregroundService", value: tHealthValue(h.foregroundService), ok: h.foregroundService === "running" || h.foregroundService === "n/a" || !hasOpenSession, blocksValid: sensorBlocksValid("foregroundService"), repair: { type: "OPEN_OS_SETTINGS", target: "APP" } },
    { sensor: "batteryOptimization", value: tHealthValue(h.batteryOptimization), ok: h.batteryOptimization !== "restricted", blocksValid: sensorBlocksValid("batteryOptimization"), repair: { type: "OPEN_OS_SETTINGS", target: "BATTERY" } },
    { sensor: "clockDriftMs", value: `${Math.round(h.clockDriftMs / 1000)} s`, ok: !h.clockDriftExceeded, blocksValid: sensorBlocksValid("clockDriftMs") },
    { sensor: "isMonitoring", value: h.isMonitoring ? t("health.ok") : "—", ok: h.isMonitoring || !hasOpenSession, blocksValid: sensorBlocksValid("isMonitoring") },
    { sensor: "mockLocation", value: h.mockLocation ? t("health.mockDetected") : t("health.mockClear"), ok: !h.mockLocation, blocksValid: sensorBlocksValid("mockLocation") },
    {
      sensor: "monitoringState",
      value: t(`health.monitoring.${h.monitoringState}`),
      ok: h.monitoringState === "IDLE" || h.monitoringState === "MONITORING" || h.monitoringState === "STARTING",
      blocksValid: sensorBlocksValid("monitoringState"),
    },
    { sensor: "lastSpatialFactAt", value: formatDateTime(h.lastSpatialFactAt), ok: readingLooksOk(h.lastSpatialFactAt, nowMs, hasOpenSession), blocksValid: sensorBlocksValid("lastSpatialFactAt") },
    { sensor: "lastHeartbeatAt", value: formatDateTime(h.lastHeartbeatAt), ok: readingLooksOk(h.lastHeartbeatAt, nowMs, hasOpenSession), blocksValid: sensorBlocksValid("lastHeartbeatAt") },
    {
      sensor: "deviceIntegrity",
      value: deviceValue(h.deviceIntegrity),
      ok: !h.deviceIntegrity?.rooted && !h.deviceIntegrity?.emulator && !h.deviceIntegrity?.developerOptionsEnabled,
      blocksValid: sensorBlocksValid("deviceIntegrity"),
    },
    { sensor: "networkTime", value: t(`health.network.${h.networkTime}`), ok: h.networkTime !== "offline", blocksValid: sensorBlocksValid("networkTime") },
  ];

  return (
    <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
      <ScreenTips
        screen="health"
        sessionState={null}
        siteCount={0}
        batteryRestricted={h.batteryOptimization === "restricted"}
        provisionalSeal={false}
        hasSplitRow={false}
        hasZeroOmitted={false}
      />
      <Text style={[styles.mode, { color: sys.degraded ? colors.statusText.warning : colors.statusText.success }]}>
        {t(`health.modes.${sys.traceMode}`)}
        {sys.degraded ? ` · ${t("screen.degraded")}` : ""}
      </Text>
      {foreground.approximate ? <ScreenStatusBanner status="degraded" message={t("health.approximateWarning")} /> : null}
      <Section title={t("health.coverage.title")}>
        <Card style={styles.card}>
          {h.monitoringCoverage ? (
            <>
              <Text style={[styles.label, { color: colors.text.primary }]}>
                {h.monitoringCoverage.coveragePercent === null
                  ? t("health.coverage.unknown")
                  : t("health.coverage.line", {
                      percent: h.monitoringCoverage.coveragePercent,
                      minutes: Math.round((h.monitoringCoverage.unmonitoredMs / 60_000) * 10) / 10,
                    })}
              </Text>
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("health.coverage.hint")}</Text>
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("health.notices.androidDisplay")}</Text>
            </>
          ) : (
            <Text style={[styles.hint, { color: colors.text.muted }]}>{t("health.coverage.empty")}</Text>
          )}
        </Card>
      </Section>
      <Section title={t("health.trust.title")}>
        <Card style={styles.card}>
          {h.locationTrust ? (
            <>
              <Text style={[styles.label, { color: colors.text.primary }]}>
                {t("health.trust.score", { score: h.locationTrust.score, label: t(`health.trust.labels.${h.locationTrust.label}`) })}
              </Text>
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("health.trust.hint")}</Text>
            </>
          ) : (
            <Text style={[styles.hint, { color: colors.text.muted }]}>{t("health.trust.empty")}</Text>
          )}
        </Card>
      </Section>
      <Section title={t("health.components.title")}>
        <Card style={styles.card}>
          {SERVICE_COMPONENTS.map((component) => {
            const beat = h.serviceHealth.find((row) => row.component === component);
            return (
              <Text key={component} style={[styles.hint, { color: colors.text.secondary }]}>
                {t(`health.components.${component}`)} · {beat ? formatDateTime(beat.lastHeartbeatMs) : t("health.components.never")}
              </Text>
            );
          })}
        </Card>
      </Section>
      {rows.map((r) => {
        const guide = guidanceForHealthSensor(r.sensor, {
          platform: Platform.OS,
          apiLevel: androidApiLevel(Platform.OS, Platform.Version),
          samsung: isSamsungManufacturer(Device.brand, Device.manufacturer),
          foreground: h.locationForeground,
          background: h.locationBackground,
          notifications: h.notifications,
          battery: h.batteryOptimization,
        });
        const repairOpensSettings = guide != null && r.repair?.type === "OPEN_OS_SETTINGS";
        return (
          <HealthRow
            key={r.sensor}
            label={t(`health.sensors.${r.sensor}`)}
            value={r.value}
            ok={r.ok}
            blocksValid={r.blocksValid}
            busy={busy}
            onRepair={!repairOpensSettings && r.repair ? () => void run(() => emit(r.repair!)) : undefined}
            guidance={
              guide ? (
                <PermissionGuidancePanel
                  body={t(guide.bodyKey)}
                  steps={guide.stepKeys.map((key) => t(key))}
                  extras={guide.extraKeys.map((key) => t(key))}
                  actionLabel={t(guide.actionLabelKey)}
                  accessibilityLabel={t("a11y.permissionSettings", { title: t(guide.titleKey) })}
                  disabled={busy}
                  onAction={() => void run(() => emit({ type: "OPEN_OS_SETTINGS", target: guide.target }))}
                />
              ) : undefined
            }
          />
        );
      })}
      <Section title={t("health.review.title")}>
        <Card style={styles.card}>
          {reviews.length === 0 ? (
            <Text style={[styles.hint, { color: colors.text.muted }]}>{t("health.review.empty")}</Text>
          ) : (
            reviews.map((session) => {
              const when = formatDateTime(session.actualStartAtMs ?? session.declaredStartAtMs);
              const reason = tReviewReason(session.bookkeeping.integrityReason);
              return (
                <Pressable
                  key={session.id}
                  onPress={() => router.push(`/session/${session.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${when}. ${reason}`}
                  style={styles.reviewHit}
                >
                  <Text style={[styles.label, { color: colors.text.primary }]}>{when}</Text>
                  <Text style={[styles.hint, { color: colors.statusText.warning }]}>{reason}</Text>
                </Pressable>
              );
            })
          )}
        </Card>
      </Section>
      <Section title={t("health.diag.title")}>
        <Card style={styles.card}>
          <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("health.diag.hint")}</Text>
          {diag.length === 0 ? (
            <Text style={[styles.hint, { color: colors.text.muted }]}>{t("health.diag.empty")}</Text>
          ) : (
            <>
              {(diagExpanded ? diag : diag.slice(0, 5)).map((event, index) => {
              const reason = diagReason(event.reason);
              return (
                <View key={`${event.atMs}-${index}`} style={styles.diagRow}>
                  <Text style={[styles.label, { color: colors.text.primary }]}>
                    {formatTime(event.atMs)} · {t(`health.diag.kinds.${event.kind}`)}
                  </Text>
                  <Text style={[styles.hint, { color: colors.text.secondary }]}>
                    {event.region ? t("health.diag.region", { id: event.region }) : t("health.diag.noRegion")}
                    {" · "}
                    {event.accuracyM === null ? t("health.diag.accuracyUnknown") : t("health.diag.accuracy", { m: Math.round(event.accuracyM) })}
                  </Text>
                  <Text style={[styles.hint, { color: event.accepted ? colors.statusText.success : colors.statusText.warning }]}>
                    {event.accepted ? t("health.diag.accepted") : t("health.diag.rejected")}
                    {reason ? ` · ${reason}` : ""}
                  </Text>
                </View>
              );
            })}
              {diag.length > 5 ? (
                <Button
                  label={diagExpanded ? t("common.showLess") : t("health.diag.showMore", { count: diag.length - 5 })}
                  variant="ghost"
                  size="sm"
                  onPress={() => setDiagExpanded((v) => !v)}
                />
              ) : null}
            </>
          )}
        </Card>
      </Section>
      <Section title={t("health.ledger.title")}>
        <Card style={styles.card}>
          {ledger.broken ? (
            <>
              <ScreenStatusBanner status="conflict" message={`${t("health.ledger.brokenTitle")} — ${t("health.ledger.brokenBody")}`} />
              {admin.hasPin ? (
                <>
                  <Input {...pinChain.props("pin")} label={t("health.ledger.pin")} value={pin} onChangeText={setPin} secureToggle />
                  <Button label={t("health.ledger.acknowledge")} disabled={busy || pin.length < PIN_MIN_LENGTH} isLoading={busy} onPress={() => void acknowledge()} />
                </>
              ) : (
                <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.adminSetup", { min: PIN_MIN_LENGTH })}</Text>
              )}
            </>
          ) : ledger.acknowledgedBreaks > 0 ? (
            <Text style={[styles.hint, { color: colors.statusText.warning }]}>{t("health.ledger.acknowledged")}</Text>
          ) : (
            <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("health.ledger.ok")}</Text>
          )}
          {ledger.broken || ledger.acknowledgedBreaks > 0 ? (
            <>
              <Button label={t("health.ledger.export")} variant="secondary" size="sm" disabled={busy} onPress={() => void run(() => emit({ type: "EXPORT_LEDGER_INCIDENT" }))} />
              <Text style={[styles.hint, { color: colors.text.muted }]}>{t("health.ledger.exportHint")}</Text>
            </>
          ) : null}
        </Card>
      </Section>
      <Section title={t("fieldCrypto.sectionTitle")}>
        <Card style={styles.card}>
          <Text style={[styles.hint, { color: colors.text.secondary }]}>{t(`fieldCrypto.status.${crypto.status}`)}</Text>
          {!crypto.platformSupported ? <ScreenStatusBanner status="degraded" message={t("fieldCrypto.web")} /> : null}
          {crypto.status === "UNAVAILABLE" ? (
            <ScreenStatusBanner status="degraded" message={`${t("fieldCrypto.unavailableTitle")} — ${t("fieldCrypto.unavailableBody")}`} />
          ) : null}
          {crypto.status === "KEY_MISSING" ? (
            <ScreenStatusBanner status="degraded" message={`${t("fieldCrypto.keyMissingTitle")} — ${t("fieldCrypto.keyMissingBody")}`} />
          ) : null}
        </Card>
      </Section>
      <Section title={t("settings.backup.title")}>
        <Card style={styles.card}>
          <Pressable
            onPress={() => router.navigate("/(tabs)/settings")}
            accessibilityRole="link"
            accessibilityLabel={t("settings.backup.title")}
            accessibilityHint={t("a11y.linkHint")}
            style={styles.reviewHit}
            testID="health-backup-link"
          >
            <Text style={[styles.hint, { color: lastBackup ? colors.text.secondary : colors.statusText.warning }]}>
              {lastBackup ? t("health.backupLast", { date: formatDateTime(lastBackup) }) : t("health.backupNever")}
            </Text>
            {(backup.data?.history.length ?? 0) > 0 ? (
              <Text style={[styles.hint, { color: colors.text.muted }]}>
                {t("settings.backup.historyItem", {
                  date: formatDateTime(backup.data!.history[0].createdAtMs),
                  sessions: backup.data!.history[0].sessions,
                  packs: backup.data!.history[0].packs,
                })}
              </Text>
            ) : null}
          </Pressable>
        </Card>
      </Section>
      {h.checkedAtMs ? (
        <Text style={[styles.caption, { color: colors.text.muted }]}>
          {formatDateTime(h.checkedAtMs)}
        </Text>
      ) : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  mode: { ...FONT.bodyStrong, marginBottom: TOKENS.spacing.md },
  caption: { ...FONT.caption, marginTop: TOKENS.spacing.md, textAlign: "right" },
  card: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.sm },
  hint: { ...FONT.caption },
  diagRow: { gap: TOKENS.spacing.xxs, paddingTop: TOKENS.spacing.sm },
  label: { ...FONT.bodyStrong },
  reviewHit: { minHeight: TOKENS.layout.minTouchTarget, justifyContent: "center" },
});
