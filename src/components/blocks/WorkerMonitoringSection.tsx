import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import type { DualTrackerState, ViewIntent } from "../../core/contracts";
import { t, tHealthValue, useLanguage } from "../../i18n";
import { settingsFooterLine } from "../../support/versionLine";
import { formatRange } from "../../utils/dateUtils";
import { ConsentActions } from "../legal/ConsentActions";
import { Button, Section, SettingsGroup, SettingsRow, StatusPill } from "../ui";
import { BackupSection } from "./BackupSection";

const permTone = (ok: boolean): "success" | "warning" => (ok ? "success" : "warning");

interface Props {
  sys: { gpsOk: boolean; backgroundOk: boolean };
  health: DualTrackerState["health"];
  settings: DualTrackerState["settings"];
  showRules: boolean;
  setShowRules: React.Dispatch<React.SetStateAction<boolean>>;
  showRetention: boolean;
  setShowRetention: React.Dispatch<React.SetStateAction<boolean>>;
  retentionRows: { periodStart: number; periodEnd: number; phase: string }[];
  emit: (intent: ViewIntent) => Promise<unknown>;
}

/** Secciones de solo lectura (Monitoreo, Reglas, Backup, Legal y pie de versión) del tab Trabajador. */
export function WorkerMonitoringSection({
  sys,
  health,
  settings,
  showRules,
  setShowRules,
  showRetention,
  setShowRetention,
  retentionRows,
  emit,
}: Props) {
  useLanguage();
  const { colors } = useTheme();
  const router = useRouter();
  const [showBackup, setShowBackup] = useState(false);
  return (
    <>
          {/* 4. Monitoreo, sitios y reglas activas (solo lectura) */}
          <Section title={t("settings.monitoring")}>
            <SettingsGroup>
              <SettingsRow
                icon="navigate-outline"
                iconTone={sys.gpsOk ? "success" : "warning"}
                title={t("health.gps")}
                rightSlot={<StatusPill tone={permTone(sys.gpsOk)} label={t(`permission.${health.locationForeground}`)} />}
              />
              <SettingsRow
                icon="radio-outline"
                iconTone={sys.backgroundOk ? "success" : "warning"}
                title={t("health.background")}
                rightSlot={<StatusPill tone={permTone(sys.backgroundOk)} label={t(`permission.${health.locationBackground}`)} />}
              />
              <SettingsRow
                icon="shield-outline"
                iconTone={health.foregroundService === "running" ? "success" : "neutral"}
                title={t("health.sensors.foregroundService")}
                rightSlot={
                  <StatusPill
                    tone={health.foregroundService === "running" ? "success" : "neutral"}
                    label={tHealthValue(health.foregroundService)}
                  />
                }
              />
              <SettingsRow
                icon="analytics-outline"
                iconTone="neutral"
                title={t("settings.traceMode")}
                value={t(`settings.traceModes.${settings.company.traceMode}`)}
              />
              <SettingsRow
                icon="pulse-outline"
                iconTone="info"
                title={t("settings.openHealth")}
                chevron
                onPress={() => router.push("/system/health")}
              />
              <SettingsRow
                icon="map-outline"
                iconTone="primary"
                title={t("cta.manageSites")}
                chevron
                onPress={() => router.push("/sites")}
              />
              <View style={styles.groupPad}>
                <Button
                  label={t("settings.openOsSettings")}
                  variant="ghost"
                  size="sm"
                  onPress={() => void emit({ type: "OPEN_OS_SETTINGS", target: "APP" })}
                />
              </View>
            </SettingsGroup>

            <SettingsGroup
              title={t("settings.rulesTitle")}
              subtitle={t("settings.rulesSubtitle")}
              collapsible
              expanded={showRules}
              onToggle={() => setShowRules((v) => !v)}
              testID="settings-rules-group"
            >
              <SettingsRow
                icon="locate-outline"
                iconTone="info"
                title={t("settings.defaultRadius")}
                value={`${settings.company.defaultRadiusM} m`}
                locked
              />
              <SettingsRow
                icon="hourglass-outline"
                iconTone="info"
                title={t("settings.arrivalDwell")}
                value={t("settings.minutesShort", { m: Math.round((settings.company.arrivalDwellMs ?? 0) / 60_000) })}
                locked
              />
              <SettingsRow
                icon="exit-outline"
                iconTone="warning"
                title={t("settings.exitWindow")}
                value={t("settings.minutesShort", { m: Math.round(settings.company.exitDecisionWindowMs / 60_000) })}
                locked
              />
              <SettingsRow
                icon="time-outline"
                iconTone="primary"
                title={t("settings.dailyTarget")}
                value={t("settings.hoursShort", { h: Number(((settings.company.dailyTargetMinutes ?? 480) / 60).toFixed(1)) })}
                locked
              />
              <SettingsRow
                icon="car-outline"
                iconTone="success"
                title={t("settings.transitPaid")}
                value={t(settings.company.transitPaid ? "settings.yes" : "settings.no")}
                locked
              />
              <SettingsRow
                icon="archive-outline"
                iconTone="neutral"
                title={t("settings.retention")}
                value={t("settings.daysShort", { d: settings.company.traceRetentionDays })}
                locked
              />
            </SettingsGroup>
          </Section>

          {/* 5. Respaldos, ayuda y legal */}
          <Section title={t("settings.backup.title")}>
            <SettingsGroup
              title={t("settings.backup.title")}
              collapsible
              expanded={showBackup}
              onToggle={() => setShowBackup((v) => !v)}
              testID="settings-backup-group"
            >
              <View style={styles.groupPad}>
                <BackupSection />
              </View>
            </SettingsGroup>

            <SettingsGroup
              title={t("settings.retentionStatus")}
              collapsible
              expanded={showRetention}
              onToggle={() => setShowRetention((v) => !v)}
            >
              <View style={styles.groupPad}>
                {retentionRows.length === 0 ? (
                  <Text style={[styles.hint, { color: colors.text.muted }]}>{t("settings.retentionEmpty")}</Text>
                ) : (
                  retentionRows.map((row) => (
                    <SettingsRow
                      key={row.periodStart}
                      title={formatRange(row.periodStart, row.periodEnd)}
                      value={t(`settings.retentionPhase.${row.phase}`)}
                    />
                  ))
                )}
              </View>
            </SettingsGroup>
          </Section>

          <Section title={t("settings.legal")}>
            <SettingsGroup>
              <SettingsRow
                icon="help-buoy-outline"
                iconTone="info"
                title={t("support.open")}
                subtitle={t("support.blurb")}
                chevron
                onPress={() => router.push("/support")}
              />
              <SettingsRow
                icon="document-text-outline"
                iconTone="neutral"
                title={t("settings.disclosure")}
                chevron
                onPress={() => router.push("/legal/disclosure")}
              />
              <SettingsRow
                icon="lock-closed-outline"
                iconTone="neutral"
                title={t("settings.retentionPolicy")}
                chevron
                onPress={() => router.push("/legal/retention")}
              />
              <ConsentActions />
            </SettingsGroup>
            <Text style={[styles.version, { color: colors.text.muted }]} testID="settings-footer">
              {settingsFooterLine()}
            </Text>
          </Section>
    </>
  );
}

const styles = StyleSheet.create({
  groupPad: { padding: TOKENS.spacing.md, gap: TOKENS.spacing.sm },
  hint: { ...FONT.caption },
  version: { ...FONT.caption, textAlign: "center", marginTop: TOKENS.spacing.xs },
});
