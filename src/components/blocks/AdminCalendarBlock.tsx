import React, { Fragment, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import type { PayrollLegalFlags } from "../../core/contracts";
import { useBusyAction, useClock, useWorkTracker } from "../../core/hooks";
import { selectCalendarHistory, selectPendingCalendarChange, selectSettings } from "../../core/selectors";
import { t, useLanguage } from "../../i18n";
import { legalFlags } from "../../utils/companyPolicy";
import { formatDateTime } from "../../utils/dateUtils";
import { ConfirmActionModal } from "../modals/ConfirmActionModal";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Input } from "../ui/Input";
import { SettingsRow } from "../ui/SettingsRow";
import { useFormFocusChain } from "../ui/formChain";
import { FORM_FIELDS } from "../ui/formFields";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const hhmm = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

type LegalFlagDraft =
  | { key: "transitionWeeklyThreshold"; value: PayrollLegalFlags["transitionWeeklyThreshold"] }
  | { key: "caDoubleTime"; value: boolean }
  | { key: "caSeventhDay"; value: boolean };

/** Subsección de calendario laboral y banderas de California en la zona de administración. */
export function AdminCalendarBlock() {
  useLanguage();
  const { colors } = useTheme();
  const { state, emit } = useWorkTracker();
  const nowMs = useClock(60_000);
  const current = calendarAtFromState(nowMs, state);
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
      <Text accessibilityRole="header" style={[styles.label, { color: colors.text.secondary }]}>{t("settings.calendar.title")}</Text>
      <SettingsRow
        title={t("settings.calendar.current")}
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

import { calendarAt } from "../../utils/dateUtils";
function calendarAtFromState(nowMs: number, state: ReturnType<typeof useWorkTracker>["state"]) {
  return calendarAt(nowMs, selectCalendarHistory(state));
}

const styles = StyleSheet.create({
  calendar: { gap: TOKENS.spacing.sm, paddingTop: TOKENS.spacing.xs },
  label: { ...FONT.label },
  hint: { ...FONT.caption },
  row: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.xs },
});
