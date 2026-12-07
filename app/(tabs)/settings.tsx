/**
 * (tabs)/settings.tsx — Ajustes y política (Arquitectura de 2 pestañas: Trabajador | Administrador).
 *  - Cabecera de identidad + selector de rol (TRABAJADOR | ADMINISTRADOR)
 *  - Pestaña Trabajador: perfil, días laborales, contacto de emergencia cifrado,
 *    notificaciones/sonido/vibración/horario de silencio, apariencia e idioma,
 *    monitoreo/sitios/reglas, respaldos y ayuda/legal.
 *  - Pestaña Administrador: AdminZonePanel (PIN/biometría + 3 tarjetas: Nómina, Operación, Portal).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  AdminZonePanel,
  BackupSection,
  KeyValueRow,
  ScreenStatusBanner,
  type SettingsDraft,
} from "../../src/components/blocks";
import { ConsentActions } from "../../src/components/legal/ConsentActions";
import { LanguageSwitch } from "../../src/components/support/LanguageSwitch";
import { ThemeSwitch } from "../../src/components/support/ThemeSwitch";
import {
  Button,
  Chip,
  Input,
  PageHeader,
  PrimaryButton,
  SAFE_EDGES,
  ScreenContainer,
  ScreenScroll,
  Section,
  SegmentedControl,
  SettingsGroup,
  SettingsRow,
  StatusPill,
} from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { FONT, TOKENS } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import type { SettingsPatch } from "../../src/core/contracts";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useWorkTracker } from "../../src/core/hooks";
import {
  selectBootError,
  selectHealth,
  selectIsAdminUnlocked,
  selectIsHydrated,
  selectRetentionStatus,
  selectSettings,
  selectSystemHealth,
} from "../../src/core/selectors";
import { getLanguage, t, tHealthValue, useLanguage } from "../../src/i18n";
import { settingsFooterLine } from "../../src/support/versionLine";
import { DEFAULT_WORK_DAYS, adminDraftErrors, isValidEmergencyPhone } from "../../src/utils/adminDraftValidation";
import { companyTimezone } from "../../src/utils/companyPolicy";
import { formatRange } from "../../src/utils/dateUtils";

/** Campos del borrador que solo se guardan con la zona admin abierta. */
const ADMIN_DRAFT_KEYS = [
  "hourlyRate",
  "employerName",
  "companyEmail",
  "overtimeMultiplier",
  "overtimePolicyId",
  "traceRetentionDays",
  "traceMode",
  "defaultRadiusM",
  "arrivalDwellMin",
  "portalUrl",
  "portalEnabled",
  "timezone",
  "transitPaid",
  "transitRateMultiplier",
  "transitCountsTowardOvertime",
  "destinationLimit",
  "dailyTargetMinutes",
  "exitDebounceMs",
  "exitDecisionWindowMs",
  "exitDecisionExpiry",
  "requireStartConfirmationOnArrival",
  "scheduledShiftStartHHmm",
] as const;

const WORKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function sameDraftValue<K extends keyof SettingsDraft>(a: SettingsDraft[K], b: SettingsDraft[K]): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return a === b;
}

export default function SettingsScreen() {
  useLanguage();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, emit } = useWorkTracker();
  const nowMs = useClock(15_000);
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();

  const settings = selectSettings(state);
  const unlocked = selectIsAdminUnlocked(state, nowMs);
  const health = selectHealth(state);
  const sys = selectSystemHealth(state);
  const retentionRows = selectRetentionStatus(state, nowMs);

  const initial = useMemo<SettingsDraft>(
    () => ({
      employeeName: settings.profile.employeeName,
      dailyReminderTime: settings.profile.dailyReminderTime,
      emergencyContactName: settings.profile.emergencyContactName ?? "",
      emergencyContactPhone: settings.profile.emergencyContactPhone ?? "",
      workDays: settings.profile.workDays ?? [...DEFAULT_WORK_DAYS],
      quietHoursEnabled: settings.profile.quietHoursEnabled === true,
      quietHoursStart: settings.profile.quietHoursStart ?? "22:00",
      quietHoursEnd: settings.profile.quietHoursEnd ?? "07:00",
      soundEnabled: settings.profile.soundEnabled !== false,
      vibrationEnabled: settings.profile.vibrationEnabled !== false,
      hourlyRate: String(settings.profile.hourlyRate),
      employerName: settings.company.employerName,
      companyEmail: settings.company.companyEmail,
      overtimeMultiplier: String(settings.company.overtimeMultiplier),
      overtimePolicyId: settings.company.overtimePolicyId,
      traceRetentionDays: String(settings.company.traceRetentionDays),
      traceMode: settings.company.traceMode,
      defaultRadiusM: String(settings.company.defaultRadiusM),
      arrivalDwellMin: String(Math.round((settings.company.arrivalDwellMs ?? 0) / 60_000)),
      portalUrl: settings.company.employerPortalUrl ?? "",
      portalEnabled: settings.company.employerPortalEnabled === true,
      timezone: companyTimezone(settings.company),
      transitPaid: settings.company.transitPaid,
      transitRateMultiplier: settings.company.transitRateMultiplier,
      transitCountsTowardOvertime: settings.company.transitCountsTowardOvertime,
      destinationLimit: settings.company.destinationLimit,
      dailyTargetMinutes: settings.company.dailyTargetMinutes ?? 480,
      exitDebounceMs: settings.company.exitDebounceMs,
      exitDecisionWindowMs: settings.company.exitDecisionWindowMs,
      exitDecisionExpiry: settings.company.exitDecisionExpiry,
      requireStartConfirmationOnArrival: settings.company.requireStartConfirmationOnArrival === true,
      scheduledShiftStartHHmm: settings.company.scheduledShiftStartHHmm ?? "",
    }),
    [settings],
  );

  const [activeTab, setActiveTab] = useState<"worker" | "admin">("worker");
  const [draft, setDraft] = useState<SettingsDraft>(initial);
  const [showRules, setShowRules] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showRetention, setShowRetention] = useState(false);
  const { busy, run } = useBusyAction();

  const seen = useRef(initial);
  const resetAfterSaveRef = useRef(false);
  useEffect(() => {
    if (resetAfterSaveRef.current) {
      resetAfterSaveRef.current = false;
      setDraft(initial);
      seen.current = initial;
      return;
    }
    const base = seen.current;
    setDraft((prev) => {
      const next: SettingsDraft = { ...initial };
      (Object.keys(prev) as (keyof SettingsDraft)[]).forEach((k) => {
        if (!sameDraftValue(prev[k], base[k])) {
          (next as Record<keyof SettingsDraft, SettingsDraft[keyof SettingsDraft]>)[k] = prev[k];
        }
      });
      return next;
    });
    seen.current = initial;
  }, [initial]);

  const discardAdminChanges = () => {
    setDraft((prev) => {
      const next = { ...prev };
      for (const k of ADMIN_DRAFT_KEYS) {
        (next as Record<keyof SettingsDraft, SettingsDraft[keyof SettingsDraft]>)[k] = initial[k];
      }
      return next;
    });
  };

  const set = <K extends keyof SettingsDraft>(k: K, v: SettingsDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = (Object.keys(draft) as (keyof SettingsDraft)[]).some((k) => !sameDraftValue(draft[k], initial[k]));

  const toggleWorkDay = (day: number) => {
    const exists = draft.workDays.includes(day);
    const next = exists ? draft.workDays.filter((d) => d !== day) : [...draft.workDays, day].sort((a, b) => a - b);
    set("workDays", next);
  };

  const num = (s: string) => Number(s.replace(",", "."));
  const rateOk = draft.hourlyRate.trim() !== "" && Number.isFinite(num(draft.hourlyRate)) && num(draft.hourlyRate) >= 0.0001;
  const phoneOk = isValidEmergencyPhone(draft.emergencyContactPhone);
  const quietStartOk = !draft.quietHoursEnabled || HHMM_RE.test(draft.quietHoursStart);
  const quietEndOk = !draft.quietHoursEnabled || HHMM_RE.test(draft.quietHoursEnd);
  const reminderOk = HHMM_RE.test(draft.dailyReminderTime);
  const workerOk = phoneOk && quietStartOk && quietEndOk && reminderOk;

  const scheduledStartTrimmed = draft.scheduledShiftStartHHmm.trim();
  const scheduledStartOk = !scheduledStartTrimmed || HHMM_RE.test(scheduledStartTrimmed);
  const adminErrors = adminDraftErrors(draft);
  const adminNumbersOk = rateOk && scheduledStartOk && Object.keys(adminErrors).length === 0;
  const adminDirty = ADMIN_DRAFT_KEYS.some((k) => !sameDraftValue(draft[k], initial[k]));
  const adminUnsaved = adminDirty && !unlocked;
  const canSave = dirty && !busy && workerOk && (!unlocked || adminNumbersOk);

  const onSave = async () => {
    if (!canSave) return { ok: false as const, code: "INVALID_VALUE" as const };
    if (adminUnsaved) return run(async () => ({ ok: false as const, code: "ADMIN_CHANGES_UNSAVED" as const }));
    const patch: SettingsPatch = {
      profile: {
        employeeName: draft.employeeName.trim(),
        language: getLanguage(),
        dailyReminderTime: draft.dailyReminderTime,
        emergencyContactName: draft.emergencyContactName.trim(),
        emergencyContactPhone: draft.emergencyContactPhone.trim(),
        workDays: draft.workDays,
        quietHoursEnabled: draft.quietHoursEnabled,
        quietHoursStart: draft.quietHoursStart,
        quietHoursEnd: draft.quietHoursEnd,
        soundEnabled: draft.soundEnabled,
        vibrationEnabled: draft.vibrationEnabled,
      },
    };
    if (unlocked) {
      if (draft.hourlyRate !== initial.hourlyRate && draft.hourlyRate.trim() !== "") {
        patch.profile!.hourlyRate = num(draft.hourlyRate);
      }
      patch.company = {
        employerName: draft.employerName.trim(),
        companyEmail: draft.companyEmail.trim(),
        overtimeMultiplier: num(draft.overtimeMultiplier),
        overtimePolicyId: draft.overtimePolicyId,
        traceRetentionDays: Math.round(num(draft.traceRetentionDays)),
        traceMode: draft.traceMode,
        defaultRadiusM: Math.round(num(draft.defaultRadiusM)),
        arrivalDwellMs: num(draft.arrivalDwellMin) * 60_000,
        employerPortalUrl: draft.portalUrl.trim() ? draft.portalUrl.trim() : null,
        employerPortalEnabled: draft.portalEnabled,
        timezone: draft.timezone,
        transitPaid: draft.transitPaid,
        transitRateMultiplier: draft.transitRateMultiplier,
        transitCountsTowardOvertime: draft.transitCountsTowardOvertime,
        destinationLimit: draft.destinationLimit,
        dailyTargetMinutes: draft.dailyTargetMinutes,
        exitDebounceMs: draft.exitDebounceMs,
        exitDecisionWindowMs: draft.exitDecisionWindowMs,
        exitDecisionExpiry: draft.exitDecisionExpiry,
        requireStartConfirmationOnArrival: draft.requireStartConfirmationOnArrival,
        scheduledShiftStartHHmm: scheduledStartTrimmed || null,
      };
    }
    const res = await run(() => emit({ type: "SAVE_SETTINGS", patch }));
    if (res && typeof res === "object" && "ok" in res && (res as { ok: boolean }).ok) {
      resetAfterSaveRef.current = true;
    }
    return res;
  };

  const profileChain = useFormFocusChain(FORM_FIELDS.settingsProfile, {
    onSubmit: () => void onSave(),
    canSubmit: canSave,
  });
  const quietChain = useFormFocusChain(FORM_FIELDS.settingsQuietHours, {
    onSubmit: () => void onSave(),
    canSubmit: canSave,
  });

  const permTone = (ok: boolean) => (ok ? "success" : "warning");
  const healthAllOk = sys.gpsOk && sys.backgroundOk;
  const displayName = settings.profile.employeeName.trim() || t("onboarding.employeeName");
  const employerLabel = settings.company.employerName.trim() || t("settings.portalUnconfigured");
  const canCallEmergency = draft.emergencyContactPhone.trim().length > 0 && phoneOk;
  const bootError = selectBootError(state);

  if (!selectIsHydrated(state)) {
    return (
      <ScreenContainer edges={SAFE_EDGES.tab}>
        <PageHeader title={t("settings.title")} helpScreen="settings" showHealth />
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenScroll
      edges={SAFE_EDGES.tab}
      refreshControl={refreshControl}
      footer={
        dirty ? (
          <>
            {adminUnsaved ? (
              <>
                <Text style={[styles.hint, { color: colors.statusText.warning }]} testID="settings-footer-admin-unsaved">
                  {t("settings.adminUnsaved")}
                </Text>
                <Button
                  label={t("settings.discardAdminChanges")}
                  variant="ghost"
                  size="sm"
                  testID="settings-discard-admin-changes"
                  onPress={discardAdminChanges}
                />
              </>
            ) : null}
            <PrimaryButton label={t("common.save")} disabled={!canSave} isLoading={busy} onPress={() => void onSave()} />
          </>
        ) : null
      }
    >
      <PageHeader title={t("settings.title")} helpScreen="settings" showHealth />
        {bootError ? <ScreenStatusBanner status="error" message={t("common.loadError")} /> : null}

      {/* Cabecera de identidad + selector de rol */}
      <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: colors.statusBg.primary, borderColor: colors.statusBorder.primary }]}>
          <Text style={[styles.avatarText, { color: colors.goldText }]}>{initialsFor(settings.profile.employeeName)}</Text>
        </View>
        <View style={styles.heroBody}>
          <Text style={[styles.heroName, { color: colors.text.primary }]} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={[styles.heroSub, { color: colors.text.secondary }]} numberOfLines={1}>
            {employerLabel}
          </Text>
          <View style={styles.heroMeta}>
            <StatusPill
              tone="info"
              label={`$${settings.profile.hourlyRate.toFixed(2)} ${t("common.perHour")}`}
            />
            <StatusPill
              tone={healthAllOk ? "success" : "warning"}
              label={t(healthAllOk ? "settings.healthReady" : "settings.healthAttention")}
            />
          </View>
        </View>
      </View>

      <SegmentedControl
        value={activeTab}
        onChange={setActiveTab}
        testID="settings-role-tabs"
        options={[
          { value: "worker", label: t("settings.tabs.worker") },
          { value: "admin", label: t("settings.tabs.admin") },
        ]}
      />

      {activeTab === "worker" ? (
        <>
          {/* 1. Perfil, días laborales y contacto de emergencia */}
          <Section title={t("settings.profile")}>
            <SettingsGroup>
              <View style={styles.groupPad}>
                <Input
                  {...profileChain.props("name")}
                  label={t("onboarding.employeeName")}
                  value={draft.employeeName}
                  onChangeText={(v) => set("employeeName", v)}
                />
                <Input
                  {...profileChain.props("reminder")}
                  label={t("onboarding.reminderTime")}
                  value={draft.dailyReminderTime}
                  onChangeText={(v) => set("dailyReminderTime", v)}
                  mask="HH:mm"
                  error={!reminderOk ? t("settings.quietHours.timeInvalid") : undefined}
                />
                <View style={styles.subHeader}>
                  <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.workDays.title")}</Text>
                  <Text style={[styles.hint, { color: colors.text.muted }]}>
                    {t("settings.workDays.selectedCount", { n: draft.workDays.length })}
                  </Text>
                </View>
                <View style={styles.daysRow}>
                  {WORKDAY_ORDER.map((day) => (
                    <Chip
                      key={day}
                      label={t(`settings.workDays.short.${day}`)}
                      selected={draft.workDays.includes(day)}
                      onPress={() => toggleWorkDay(day)}
                    />
                  ))}
                </View>
                <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.workDays.hint")}</Text>
              </View>
            </SettingsGroup>

            <SettingsGroup title={t("settings.emergency.title")}>
              <View style={styles.groupPad}>
                <Input
                  {...profileChain.props("emergencyName")}
                  label={t("settings.emergency.name")}
                  value={draft.emergencyContactName}
                  onChangeText={(v) => set("emergencyContactName", v)}
                />
                <Input
                  {...profileChain.props("emergencyPhone")}
                  label={t("settings.emergency.phone")}
                  value={draft.emergencyContactPhone}
                  onChangeText={(v) => set("emergencyContactPhone", v)}
                  keyboardType="phone-pad"
                  error={!phoneOk ? t("settings.emergency.phoneInvalid") : undefined}
                />
                <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.emergency.hint")}</Text>
                {canCallEmergency ? (
                  <Button
                    label={t("settings.emergency.call")}
                    variant="secondary"
                    size="sm"
                    iconName="call-outline"
                    onPress={() => void Linking.openURL(`tel:${draft.emergencyContactPhone.trim()}`)}
                  />
                ) : null}
              </View>
            </SettingsGroup>
          </Section>

          {/* 2. Notificaciones, sonido, vibración y horario de silencio */}
          <Section title={t("settings.alerts.title")}>
            <SettingsGroup>
              <SettingsRow
                icon="volume-high-outline"
                iconTone="primary"
                title={t("settings.alerts.sound")}
                subtitle={t("settings.alerts.soundHint")}
                switchValue={draft.soundEnabled}
                onSwitchChange={(v) => set("soundEnabled", v)}
              />
              <SettingsRow
                icon="phone-portrait-outline"
                iconTone="info"
                title={t("settings.alerts.vibration")}
                subtitle={t("settings.alerts.vibrationHint")}
                switchValue={draft.vibrationEnabled}
                onSwitchChange={(v) => set("vibrationEnabled", v)}
              />
              <SettingsRow
                icon="moon-outline"
                iconTone="warning"
                title={t("settings.quietHours.enabled")}
                subtitle={t("settings.quietHours.hint")}
                switchValue={draft.quietHoursEnabled}
                onSwitchChange={(v) => set("quietHoursEnabled", v)}
              />
              {draft.quietHoursEnabled ? (
                <View style={styles.groupPad}>
                  <Input
                    {...quietChain.props("quietStart")}
                    label={t("settings.quietHours.start")}
                    value={draft.quietHoursStart}
                    onChangeText={(v) => set("quietHoursStart", v)}
                    mask="HH:mm"
                    error={!quietStartOk ? t("settings.quietHours.timeInvalid") : undefined}
                  />
                  <Input
                    {...quietChain.props("quietEnd")}
                    label={t("settings.quietHours.end")}
                    value={draft.quietHoursEnd}
                    onChangeText={(v) => set("quietHoursEnd", v)}
                    mask="HH:mm"
                    error={!quietEndOk ? t("settings.quietHours.timeInvalid") : undefined}
                  />
                </View>
              ) : null}
            </SettingsGroup>
          </Section>

          {/* 3. Apariencia e idioma */}
          <Section title={t("settings.experience")}>
            <SettingsGroup>
              <View style={styles.groupPad}>
                <LanguageSwitch />
                <ThemeSwitch />
                <SegmentedControl
                  label={t("settings.comprobanteTheme")}
                  value={settings.profile.comprobanteTheme === "dark" ? "dark" : "light"}
                  onChange={(v) => void emit({ type: "SAVE_SETTINGS", patch: { profile: { comprobanteTheme: v } } })}
                  options={[
                    { value: "light", label: t("settings.comprobanteLight") },
                    { value: "dark", label: t("settings.comprobanteDark") },
                  ]}
                />
                <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.comprobanteThemeHint")}</Text>
              </View>
              <SettingsRow
                icon="contrast-outline"
                iconTone="primary"
                title={t("settings.highContrast")}
                subtitle={t("settings.highContrastHint")}
                switchValue={settings.profile.highContrast === true}
                onSwitchChange={() =>
                  void emit({
                    type: "SAVE_SETTINGS",
                    patch: { profile: { highContrast: settings.profile.highContrast !== true } },
                  })
                }
              />
            </SettingsGroup>
          </Section>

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
                    <KeyValueRow
                      key={row.periodStart}
                      label={formatRange(row.periodStart, row.periodEnd)}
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
      ) : (
        <Section title={t("settings.admin")}>
          <AdminZonePanel
            draft={draft}
            set={set}
            adminUnsaved={adminUnsaved}
            busy={busy}
            run={run}
            canSave={canSave}
            onSave={onSave}
            onDiscardAdminChanges={discardAdminChanges}
          />
        </Section>
      )}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: TOKENS.spacing.md,
    borderRadius: TOKENS.radius.lg,
    borderWidth: TOKENS.layout.hairline,
    gap: TOKENS.spacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: TOKENS.radius.round,
    borderWidth: TOKENS.layout.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { ...FONT.h3 },
  heroBody: { flex: 1, gap: TOKENS.spacing.xxs },
  heroName: { ...FONT.bodyStrong },
  heroSub: { ...FONT.caption },
  heroMeta: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.xs, marginTop: TOKENS.spacing.xxs },
  groupPad: { padding: TOKENS.spacing.md, gap: TOKENS.spacing.sm },
  subHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: TOKENS.spacing.xs },
  label: { ...FONT.label },
  daysRow: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.xs },
  hint: { ...FONT.caption },
  version: { ...FONT.caption, textAlign: "center", marginTop: TOKENS.spacing.xs },
});
