import React, { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS, font } from "../../constants/theme";
import { PIN_MIN_LENGTH } from "../../constants/security";
import { useTheme } from "../../context/ThemeContext";
import type { PayrollLegalFlags, TraceMode } from "../../core/contracts";
import { useBusyAction, useClock, useQuery, useWorkTracker } from "../../core/hooks";
import {
  selectAdmin,
  selectCalendarHistory,
  selectIsAdminUnlocked,
  selectPendingCalendarChange,
  selectSettings,
} from "../../core/selectors";
import { t, useLanguage } from "../../i18n";
import { adminDraftErrors } from "../../utils/adminDraftValidation";
import { isWeakAdminPin } from "../../utils/adminPin";
import { legalFlags } from "../../utils/companyPolicy";
import { PAYROLL_TIMEZONES, calendarAt, formatDateTime } from "../../utils/dateUtils";
import { ConfirmActionModal } from "../modals/ConfirmActionModal";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Chip } from "../ui/Chip";
import { Input } from "../ui/Input";
import { SegmentedControl } from "../ui/SegmentedControl";
import { SettingsGroup } from "../ui/SettingsGroup";
import { SettingsRow } from "../ui/SettingsRow";
import { StepperRow } from "../ui/StepperRow";
import { useFormFocusChain } from "../ui/formChain";
import { FORM_FIELDS } from "../ui/formFields";
import { KeyValueRow } from "./KeyValueRow";

const TIMEZONE_LABEL: Record<(typeof PAYROLL_TIMEZONES)[number], string> = {
  "America/Los_Angeles": "pacific",
  "America/Denver": "mountain",
  "America/Phoenix": "arizona",
  "America/Chicago": "central",
  "America/New_York": "eastern",
  "America/Anchorage": "alaska",
  "Pacific/Honolulu": "hawaii",
  "America/Guatemala": "guatemala",
  "America/El_Salvador": "elSalvador",
  "America/Tegucigalpa": "honduras",
  "America/Managua": "nicaragua",
  "America/Costa_Rica": "costaRica",
  "America/Panama": "panama",
  "America/Belize": "belize",
};

export interface SettingsDraft {
  employeeName: string;
  dailyReminderTime: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  workDays: number[];
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  hourlyRate: string;
  employerName: string;
  companyEmail: string;
  overtimeMultiplier: string;
  overtimePolicyId: string;
  traceRetentionDays: string;
  traceMode: TraceMode;
  defaultRadiusM: string;
  arrivalDwellMin: string;
  portalUrl: string;
  portalEnabled: boolean;
  timezone: string;
  transitPaid: boolean;
  transitRateMultiplier: number;
  transitCountsTowardOvertime: boolean;
  destinationLimit: number;
  dailyTargetMinutes: number;
  exitDebounceMs: number;
  exitDecisionWindowMs: number;
  exitDecisionExpiry: "CONFLICT" | "AUTO_IF_CONFIRMED_OUTSIDE";
  requireStartConfirmationOnArrival: boolean;
  scheduledShiftStartHHmm: string;
}

interface AdminZonePanelProps {
  draft: SettingsDraft;
  set: <K extends keyof SettingsDraft>(k: K, v: SettingsDraft[K]) => void;
  adminUnsaved: boolean;
  busy: boolean;
  run: <T>(fn: () => Promise<T> | T) => Promise<T | undefined>;
  canSave: boolean;
  onSave: () => Promise<unknown>;
  onDiscardAdminChanges?: () => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AdminZonePanel({
  draft,
  set,
  adminUnsaved,
  busy,
  run,
  canSave,
  onSave,
  onDiscardAdminChanges,
}: AdminZonePanelProps) {
  useLanguage();
  const { colors } = useTheme();
  const { state, emit, queries } = useWorkTracker();
  const nowMs = useClock(15_000);
  const settings = selectSettings(state);
  const admin = selectAdmin(state);
  const unlocked = selectIsAdminUnlocked(state, nowMs);

  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [showTimezones, setShowTimezones] = useState(false);
  const [showProvision, setShowProvision] = useState(false);

  const { busy: provisioning, run: runProvision } = useBusyAction();
  const queue = useQuery(
    () => queries.listOfflineQueue(),
    [settings.company.employerPortalUrl ?? "", settings.company.employerPortalEnabled === true],
    ["packs", "settings"],
  );

  const biometricAvailable = useQuery(() => queries.isBiometricAvailable(), [admin.hasPin]);
  const provisionPreview = useQuery(
    () => queries.previewEmployerCode(code, fingerprint),
    ["employer-code", code, fingerprint, admin.pinOrigin, admin.hasPin],
  );
  const codeFingerprint = provisionPreview.data?.fingerprint ?? null;
  const showFingerprint = provisionPreview.data?.needsFingerprint === true;
  const canProvision = code.trim().length > 0 && !busy && !provisioning && provisionPreview.data?.confirmed === true;
  const provisionFields = useMemo(
    () => (showFingerprint ? FORM_FIELDS.settingsProvision : FORM_FIELDS.settingsProvision.filter((field) => field.id === "code")),
    [showFingerprint],
  );

  const num = (s: string) => Number(s.replace(",", "."));
  const parsedRate = num(draft.hourlyRate);
  const parsedMult = num(draft.overtimeMultiplier);
  const rateOk = draft.hourlyRate.trim() !== "" && Number.isFinite(parsedRate) && parsedRate >= 0.0001;
  const multOk = draft.overtimeMultiplier.trim() !== "" && Number.isFinite(parsedMult) && parsedMult >= 1;
  const previewTotal10h = rateOk && multOk ? 8 * parsedRate + 2 * parsedRate * parsedMult : null;

  const scheduledStartTrimmed = draft.scheduledShiftStartHHmm.trim();
  const scheduledStartOk = !scheduledStartTrimmed || /^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledStartTrimmed);
  const adminErrors = adminDraftErrors(draft);
  const fieldError = (k: keyof typeof adminErrors) => {
    const e = adminErrors[k];
    if (!e) return undefined;
    return e === "number" ? t("settings.numberInvalid") : t(`settings.validation.${e}`);
  };

  const onAdminPin = () =>
    run(async () => {
      const res = await emit(admin.hasPin ? { type: "UNLOCK_ADMIN", pin } : { type: "SETUP_ADMIN_PIN", pin });
      setPin("");
      return res;
    });

  const onProvision = () =>
    runProvision(async () => {
      const res = await emit({
        type: "PROVISION_ADMIN_PIN",
        code: code.trim(),
        ...(showFingerprint && fingerprint.trim() ? { fingerprint: fingerprint.trim() } : {}),
      });
      setCode("");
      setFingerprint("");
      return res;
    });

  const pinChain = useFormFocusChain(FORM_FIELDS.settingsPin, {
    onSubmit: () => void onAdminPin(),
    canSubmit: pin.length >= PIN_MIN_LENGTH && !busy && admin.status !== "locked_out",
  });
  const adminChain = useFormFocusChain(FORM_FIELDS.settingsAdmin, {
    onSubmit: () => void onSave(),
    canSubmit: canSave && unlocked,
  });
  const provisionChain = useFormFocusChain(provisionFields, {
    onSubmit: () => void onProvision(),
    canSubmit: canProvision,
  });

  const portalLabel = !settings.company.employerPortalUrl?.trim()
    ? t("settings.portalUnconfigured")
    : settings.company.employerPortalEnabled === true
      ? t("settings.portalActive")
      : t("settings.portalDisabled");

  const remainingMs = admin.unlockedUntilMs ? Math.max(0, admin.unlockedUntilMs - nowMs) : 0;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.originHint, { color: colors.text.secondary }]}>
        {admin.pinOrigin === "EMPLOYER" ? t("settings.pinEmployer") : t("settings.pinLocal")}
      </Text>

      {!unlocked ? (
        <>
          <Card style={styles.card}>
            {adminUnsaved ? (
              <>
                <Text style={[styles.hint, { color: colors.statusText.warning }]} testID="settings-admin-unsaved">
                  {t("settings.adminUnsaved")}
                </Text>
                {onDiscardAdminChanges ? (
                  <Button
                    label={t("settings.discardAdminChanges")}
                    variant="ghost"
                    size="sm"
                    onPress={onDiscardAdminChanges}
                  />
                ) : null}
              </>
            ) : null}
            <View style={styles.lockHeader}>
              <View style={[styles.lockBadge, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="lock-closed-outline" size={ICON.lg} color={colors.goldText} />
              </View>
              <Text style={[styles.hint, { color: colors.text.secondary, flex: 1 }]}>
                {admin.hasPin ? t("settings.adminLocked") : t("settings.adminSetup", { min: PIN_MIN_LENGTH })}
              </Text>
            </View>
            {admin.hasPin && settings.device.biometricAdminEnabled === true && biometricAvailable.data === true ? (
              <Button
                label={t("settings.biometricUnlock")}
                variant="secondary"
                iconName="finger-print-outline"
                disabled={busy || admin.status === "locked_out"}
                onPress={() => void run(() => emit({ type: "UNLOCK_ADMIN_BIOMETRIC" }))}
              />
            ) : null}
            <Input
              {...pinChain.props("pin")}
              label={t("settings.pin")}
              value={pin}
              onChangeText={setPin}
              secureToggle
              hint={!admin.hasPin && isWeakAdminPin(pin) ? t("settings.weakPinWarning") : undefined}
            />
            <Button
              label={admin.hasPin ? t("settings.unlock") : t("settings.setPin")}
              variant={pin.length >= PIN_MIN_LENGTH ? "primary" : "secondary"}
              disabled={pin.length < PIN_MIN_LENGTH || busy || admin.status === "locked_out"}
              isLoading={busy && admin.status === "validating"}
              onPress={() => void onAdminPin()}
            />
          </Card>

          <SettingsGroup
            title={t("settings.provisionToggle")}
            collapsible
            expanded={showProvision}
            onToggle={() => setShowProvision((v) => !v)}
          >
            <View style={styles.groupBody}>
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.provisionHint")}</Text>
              <Input
                {...provisionChain.props("code")}
                label={t("settings.provisionCode")}
                value={code}
                onChangeText={setCode}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {showFingerprint ? (
                <>
                  <Text style={[styles.hint, { color: colors.text.primary }]}>
                    {t("settings.provisionFingerprintShown", { fingerprint: codeFingerprint ?? "" })}
                  </Text>
                  <Input
                    {...provisionChain.props("fingerprint")}
                    label={t("settings.provisionFingerprint")}
                    value={fingerprint}
                    onChangeText={setFingerprint}
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />
                  <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.provisionFingerprintHint")}</Text>
                </>
              ) : null}
              <Button
                label={t("settings.provisionSubmit")}
                variant={canProvision ? "primary" : "secondary"}
                disabled={!canProvision}
                isLoading={provisioning}
                onPress={() => void onProvision()}
              />
            </View>
          </SettingsGroup>
        </>
      ) : (
        <>
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.statusBg.primary,
                borderColor: colors.statusBorder.primary,
              },
            ]}
          >
            <View style={styles.bannerLeft}>
              <Ionicons name="shield-checkmark-outline" size={ICON.md} color={colors.goldText} />
              <Text style={[styles.bannerText, { color: colors.goldText }]}>
                {t("settings.adminUnlockedFor", { time: formatCountdown(remainingMs) })}
              </Text>
            </View>
            <Button
              label={t("settings.lock")}
              variant="ghost"
              size="sm"
              iconName="lock-closed-outline"
              onPress={() => void emit({ type: "LOCK_ADMIN" })}
            />
          </View>

          {/* Tarjeta 1: Nómina, tarifa y California */}
          <SettingsGroup title={t("settings.adminCards.payroll")} testID="admin-card-payroll">
            <View style={styles.groupBody}>
              <Input
                {...adminChain.props("rate")}
                label={t("onboarding.hourlyRate")}
                value={draft.hourlyRate}
                onChangeText={(v) => set("hourlyRate", v)}
                prefix="$"
                suffix={t("common.perHour")}
                error={!rateOk ? (Number.isFinite(parsedRate) ? t("onboarding.rateInvalid") : t("settings.numberInvalid")) : undefined}
              />
              <Input
                {...adminChain.props("multiplier")}
                label={t("settings.overtimeMultiplier")}
                value={draft.overtimeMultiplier}
                onChangeText={(v) => set("overtimeMultiplier", v)}
                error={fieldError("overtimeMultiplier")}
              />
              {previewTotal10h !== null ? (
                <View
                  style={[
                    styles.previewBox,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                  testID="payroll-preview-10h"
                >
                  <Text style={[styles.previewLabel, { color: colors.text.secondary }]}>
                    {t("settings.payrollPreview")}
                  </Text>
                  <Text style={[styles.previewValue, { color: colors.goldText }]}>
                    {t("settings.payrollPreviewFormula", { total: `$${previewTotal10h.toFixed(2)}` })}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.overtimePolicy")}</Text>
              <View style={styles.row}>
                {queries.payrollPolicies().map((p) => {
                  const key = `settings.policies.${p.id}`;
                  const label = t(key);
                  return (
                    <Chip
                      key={p.id}
                      label={label === key ? p.label : label}
                      selected={draft.overtimePolicyId === p.id}
                      onPress={() => set("overtimePolicyId", p.id)}
                    />
                  );
                })}
              </View>
              <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.timezone")}</Text>
              <View style={styles.row}>
                {(showTimezones ? PAYROLL_TIMEZONES : PAYROLL_TIMEZONES.filter((z) => z === draft.timezone)).map((zone) => (
                  <Chip
                    key={zone}
                    label={t(`settings.timezones.${TIMEZONE_LABEL[zone]}`)}
                    selected={draft.timezone === zone}
                    onPress={() => set("timezone", zone)}
                  />
                ))}
              </View>
              <Button
                label={t(showTimezones ? "settings.hideTimezones" : "settings.changeTimezone")}
                variant="ghost"
                size="sm"
                onPress={() => setShowTimezones((v) => !v)}
              />
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.timezoneHint")}</Text>
              <WorkCalendarBlock />
            </View>
          </SettingsGroup>

          {/* Tarjeta 2: Operación, traslado y geocerca */}
          <SettingsGroup title={t("settings.adminCards.operations")} testID="admin-card-operations">
            <SettingsRow
              icon="car-outline"
              iconTone="primary"
              title={t("settings.transitPaid")}
              switchValue={draft.transitPaid}
              onSwitchChange={(v) => set("transitPaid", v)}
            />
            <StepperRow
              title={t("settings.transitRate")}
              valueLabel={`${draft.transitRateMultiplier.toFixed(2)}×`}
              canDecrement={draft.transitRateMultiplier > 0}
              canIncrement={draft.transitRateMultiplier < 10}
              onDecrement={() => set("transitRateMultiplier", Math.max(0, Number((draft.transitRateMultiplier - 0.25).toFixed(2))))}
              onIncrement={() => set("transitRateMultiplier", Math.min(10, Number((draft.transitRateMultiplier + 0.25).toFixed(2))))}
            />
            <SettingsRow
              icon="timer-outline"
              iconTone="info"
              title={t("settings.transitOvertime")}
              switchValue={draft.transitCountsTowardOvertime}
              onSwitchChange={(v) => set("transitCountsTowardOvertime", v)}
            />
            <View style={styles.groupBody}>
              <Input
                {...adminChain.props("radius")}
                label={t("settings.defaultRadius")}
                value={draft.defaultRadiusM}
                onChangeText={(v) => set("defaultRadiusM", v)}
                error={fieldError("defaultRadiusM")}
              />
              <Input
                {...adminChain.props("arrivalDwell")}
                label={t("settings.arrivalDwell")}
                value={draft.arrivalDwellMin}
                onChangeText={(v) => set("arrivalDwellMin", v)}
                error={fieldError("arrivalDwellMin")}
              />
              <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("settings.arrivalDwellHint")}</Text>
              <Input
                {...adminChain.props("retention")}
                label={t("settings.retention")}
                value={draft.traceRetentionDays}
                onChangeText={(v) => set("traceRetentionDays", v)}
                error={fieldError("traceRetentionDays")}
              />
              <SegmentedControl
                label={t("settings.traceMode")}
                value={draft.traceMode}
                onChange={(m) => set("traceMode", m)}
                options={[
                  { value: "PERIMETER", label: t("settings.traceModes.PERIMETER") },
                  { value: "BREADCRUMB", label: t("settings.traceModes.BREADCRUMB") },
                ]}
              />
              <SegmentedControl
                label={t("settings.exitExpiry")}
                value={draft.exitDecisionExpiry}
                onChange={(v) => set("exitDecisionExpiry", v)}
                options={[
                  { value: "CONFLICT", label: t("settings.exitExpiryConflict") },
                  { value: "AUTO_IF_CONFIRMED_OUTSIDE", label: t("settings.exitExpiryAuto") },
                ]}
              />
            </View>
            <StepperRow
              title={t("settings.destinationLimit")}
              valueLabel={String(draft.destinationLimit)}
              canDecrement={draft.destinationLimit > 1}
              canIncrement={draft.destinationLimit < 500}
              onDecrement={() => set("destinationLimit", Math.max(1, draft.destinationLimit - 1))}
              onIncrement={() => set("destinationLimit", Math.min(500, draft.destinationLimit + 1))}
            />
            <StepperRow
              title={t("settings.dailyTarget")}
              valueLabel={t("settings.hoursShort", { h: Number((draft.dailyTargetMinutes / 60).toFixed(1)) })}
              canDecrement={draft.dailyTargetMinutes > 60}
              canIncrement={draft.dailyTargetMinutes < 960}
              onDecrement={() => set("dailyTargetMinutes", Math.max(60, draft.dailyTargetMinutes - 30))}
              onIncrement={() => set("dailyTargetMinutes", Math.min(960, draft.dailyTargetMinutes + 30))}
            />
            <StepperRow
              title={t("settings.exitDebounce")}
              valueLabel={t("settings.secondsShort", { s: Math.round(draft.exitDebounceMs / 1000) })}
              canDecrement={draft.exitDebounceMs > 0}
              canIncrement={draft.exitDebounceMs < 600_000}
              onDecrement={() => set("exitDebounceMs", Math.max(0, draft.exitDebounceMs - 15_000))}
              onIncrement={() => set("exitDebounceMs", Math.min(600_000, draft.exitDebounceMs + 15_000))}
            />
            <StepperRow
              title={t("settings.exitWindow")}
              valueLabel={t("settings.minutesShort", { m: Math.round(draft.exitDecisionWindowMs / 60_000) })}
              canDecrement={draft.exitDecisionWindowMs > 300_000}
              canIncrement={draft.exitDecisionWindowMs < 7_200_000}
              onDecrement={() => set("exitDecisionWindowMs", Math.max(300_000, draft.exitDecisionWindowMs - 300_000))}
              onIncrement={() => set("exitDecisionWindowMs", Math.min(7_200_000, draft.exitDecisionWindowMs + 300_000))}
            />
            <SettingsRow
              icon="play-circle-outline"
              iconTone="primary"
              title={t("settings.requireStartConfirm")}
              subtitle={t("settings.requireStartConfirmHint")}
              switchValue={draft.requireStartConfirmationOnArrival}
              onSwitchChange={(v) => set("requireStartConfirmationOnArrival", v)}
            />
            {draft.requireStartConfirmationOnArrival ? (
              <View style={styles.groupBody}>
                <Input
                  label={t("settings.scheduledShiftStart")}
                  value={draft.scheduledShiftStartHHmm}
                  onChangeText={(v) => set("scheduledShiftStartHHmm", v)}
                  placeholder="08:00"
                  mask="HH:mm"
                  error={scheduledStartOk ? undefined : t("settings.validation.time")}
                />
              </View>
            ) : null}
          </SettingsGroup>

          {/* Tarjeta 3: Empresa y portal */}
          <SettingsGroup title={t("settings.adminCards.portal")} testID="admin-card-portal">
            <View style={styles.groupBody}>
              <Input
                {...adminChain.props("employer")}
                label={t("settings.employerName")}
                value={draft.employerName}
                onChangeText={(v) => set("employerName", v)}
              />
              <Input
                {...adminChain.props("email")}
                label={t("settings.companyEmail")}
                value={draft.companyEmail}
                onChangeText={(v) => set("companyEmail", v)}
                error={fieldError("companyEmail")}
              />
              <Input
                {...adminChain.props("portalUrl")}
                label={t("settings.portalUrl")}
                value={draft.portalUrl}
                onChangeText={(v) => set("portalUrl", v)}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <SegmentedControl
                label={t("settings.portalOn")}
                value={draft.portalEnabled ? "on" : "off"}
                onChange={(v) => set("portalEnabled", v === "on")}
                options={[
                  { value: "off", label: t("settings.portalOff") },
                  { value: "on", label: t("settings.portalOn") },
                ]}
              />
              <Text style={[styles.hint, { color: colors.text.primary }]}>{portalLabel}</Text>
              <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.portalQueue")}</Text>
              {(queue.data ?? []).length === 0 ? (
                <Text style={[styles.hint, { color: colors.text.muted }]}>{t("settings.queueEmpty")}</Text>
              ) : (
                (queue.data ?? []).map((item) => (
                  <KeyValueRow key={item.id} label={item.packId} value={t(`settings.queue.${item.status}`)} />
                ))
              )}
            </View>
            {biometricAvailable.data === true ? (
              <SettingsRow
                icon="finger-print-outline"
                iconTone="primary"
                title={t("settings.biometricToggle")}
                subtitle={t("settings.biometricHint")}
                switchValue={settings.device.biometricAdminEnabled === true}
                onSwitchChange={() =>
                  void emit({
                    type: "SAVE_SETTINGS",
                    patch: { device: { biometricAdminEnabled: settings.device.biometricAdminEnabled !== true } },
                  })
                }
              />
            ) : null}
          </SettingsGroup>
        </>
      )}
    </View>
  );
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function WorkCalendarBlock() {
  const { colors } = useTheme();
  const { state, emit } = useWorkTracker();
  const nowMs = useClock(60_000);
  const current = calendarAt(nowMs, selectCalendarHistory(state));
  const pending = selectPendingCalendarChange(state, nowMs);
  const flags = legalFlags(selectSettings(state).company);
  const [start, setStart] = useState(hhmm(current.workdayStartMinutes));
  const [day, setDay] = useState<number>(current.workweekStartDay);
  const seenCal = useRef({ start: hhmm(current.workdayStartMinutes), day: current.workweekStartDay });

  useEffect(() => {
    const nextStart = hhmm(current.workdayStartMinutes);
    const nextDay = current.workweekStartDay;
    if (seenCal.current.start !== nextStart) {
      setStart((prev) => (prev === seenCal.current.start ? nextStart : prev));
    }
    if (seenCal.current.day !== nextDay) {
      setDay((prev) => (prev === seenCal.current.day ? nextDay : prev));
    }
    seenCal.current = { start: nextStart, day: nextDay };
  }, [current.workdayStartMinutes, current.workweekStartDay]);

  const { busy, run: guard } = useBusyAction();
  const [pendingFlag, setPendingFlag] = useState<LegalFlagDraft | null>(null);
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(start.trim());
  const minutes = m ? Number(m[1]) * 60 + Number(m[2]) : null;
  const changed = minutes !== null && (minutes !== current.workdayStartMinutes || day !== current.workweekStartDay);
  const run = (intent: Parameters<typeof emit>[0]) => guard(() => emit(intent));
  const askFlag = (draft: LegalFlagDraft) => {
    if (busy || pendingFlag || flags[draft.key] === draft.value) return;
    setPendingFlag(draft);
  };
  const applyFlag = () => {
    if (!pendingFlag) return;
    const draft = pendingFlag;
    void guard(async () => {
      const stored = selectSettings(state).company.payrollLegalFlags ?? {};
      const res = await emit({ type: "SAVE_SETTINGS", patch: { company: { payrollLegalFlags: { ...stored, [draft.key]: draft.value } } } });
      if (res.ok) setPendingFlag(null);
      return res;
    });
  };
  const calendarChain = useFormFocusChain(FORM_FIELDS.settingsCalendar, {
    canSubmit: changed && !busy,
    onSubmit: () => {
      if (minutes === null || !changed) return;
      void run({ type: "SAVE_SETTINGS", patch: { calendar: { workdayStartMinutes: minutes, workweekStartDay: day } } });
    },
  });

  return (
    <View style={styles.calendar}>
      <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.calendar.title")}</Text>
      <KeyValueRow
        label={t("settings.calendar.current")}
        value={`${hhmm(current.workdayStartMinutes)} · ${t(`settings.calendar.days.${current.workweekStartDay}`)}`}
      />
      {pending ? (
        <>
          <Text style={[styles.hint, { color: colors.statusText.warning }]}>
            {t("settings.calendar.pending", {
              start: hhmm(pending.workdayStartMinutes),
              day: t(`settings.calendar.days.${pending.workweekStartDay}`),
              date: formatDateTime(pending.effectiveFromMs),
            })}
          </Text>
          <Button
            label={t("settings.calendar.cancel")}
            variant="secondary"
            size="sm"
            disabled={busy}
            onPress={() => void run({ type: "CANCEL_CALENDAR_CHANGE" })}
          />
        </>
      ) : (
        <>
          <Input
            {...calendarChain.props("start")}
            label={t("settings.calendar.workdayStart")}
            value={start}
            onChangeText={setStart}
            placeholder="00:00"
            mask="HH:mm"
          />
          <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.calendar.weekStart")}</Text>
          <View style={styles.row}>
            {WEEKDAYS.map((d) => (
              <Chip key={d} label={t(`settings.calendar.days.${d}`)} selected={day === d} onPress={() => setDay(d)} />
            ))}
          </View>
          <Text style={[styles.hint, { color: colors.text.muted }]}>{t("settings.calendar.hint")}</Text>
          <Button
            label={t("settings.calendar.schedule")}
            size="sm"
            disabled={!changed || busy}
            isLoading={busy}
            onPress={() => void run({ type: "SAVE_SETTINGS", patch: { calendar: { workdayStartMinutes: minutes!, workweekStartDay: day } } })}
          />
        </>
      )}
      <Text style={[styles.label, { color: colors.text.secondary }]}>{t("settings.calendar.transitionThreshold")}</Text>
      <View style={styles.row}>
        {(["FULL", "PRORATED"] as const).map((v) => (
          <Chip
            key={v}
            label={t(`settings.calendar.threshold.${v}`)}
            selected={flags.transitionWeeklyThreshold === v}
            onPress={() => askFlag({ key: "transitionWeeklyThreshold", value: v })}
          />
        ))}
      </View>
      {(["caDoubleTime", "caSeventhDay"] as const).map((flag) => (
        <Fragment key={flag}>
          <Text style={[styles.label, { color: colors.text.secondary }]}>{t(`settings.calendar.${flag}`)}</Text>
          <View style={styles.row}>
            {([false, true] as const).map((v) => (
              <Chip
                key={String(v)}
                label={t(v ? "settings.calendar.flagOn" : "settings.calendar.flagOff")}
                selected={flags[flag] === v}
                onPress={() => askFlag({ key: flag, value: v })}
              />
            ))}
          </View>
        </Fragment>
      ))}
      <Text style={[styles.hint, { color: colors.text.muted }]}>{t("settings.legalReview")}</Text>
      <ConfirmActionModal
        visible={pendingFlag !== null}
        title={t("settings.legalFlagTitle")}
        description={t("settings.legalFlagBody")}
        confirmLabel={t("common.confirm")}
        tone="warning"
        requireSwipe
        busy={busy}
        onCancel={() => setPendingFlag(null)}
        onConfirm={applyFlag}
      />
    </View>
  );
}

type LegalFlagDraft =
  | { key: "transitionWeeklyThreshold"; value: PayrollLegalFlags["transitionWeeklyThreshold"] }
  | { key: "caDoubleTime"; value: boolean }
  | { key: "caSeventhDay"; value: boolean };

const styles = StyleSheet.create({
  wrap: { gap: TOKENS.spacing.md },
  originHint: { ...FONT.caption },
  card: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.sm },
  groupBody: { padding: TOKENS.spacing.md, gap: TOKENS.spacing.sm },
  lockHeader: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.sm },
  lockBadge: {
    width: 40,
    height: 40,
    borderRadius: TOKENS.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: TOKENS.spacing.md,
    paddingVertical: TOKENS.spacing.xs,
    borderRadius: TOKENS.radius.md,
    borderWidth: TOKENS.layout.hairline,
    gap: TOKENS.spacing.sm,
  },
  bannerLeft: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.xs, flex: 1 },
  bannerText: { ...FONT.caption, ...font("600"), ...FONT.tabularNums },
  previewBox: {
    padding: TOKENS.spacing.sm,
    borderRadius: TOKENS.radius.md,
    borderWidth: TOKENS.layout.hairline,
    gap: TOKENS.spacing.xxs,
  },
  previewLabel: { ...FONT.caption },
  previewValue: { ...FONT.bodyStrong, ...FONT.tabularNums },
  label: { ...FONT.label, marginTop: TOKENS.spacing.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.sm, marginBottom: TOKENS.spacing.xs },
  hint: { ...FONT.caption },
  calendar: { gap: TOKENS.spacing.sm, marginTop: TOKENS.spacing.sm },
});
