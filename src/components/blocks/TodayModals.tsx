import React from "react";
import { Text } from "react-native";
import type { CompanyPolicy, DualTrackerState, SessionRecord, Site, SiteDraft } from "../../core/contracts";
import { selectActiveCrossesWorkday, selectLunchElapsedMs } from "../../core/selectors";
import { t, useLanguage } from "../../i18n";
import { legalFlags } from "../../utils/companyPolicy";
import { formatDuration, formatTime, wallMinutesOnOrAfter } from "../../utils/dateUtils";
import { useTheme } from "../../context/ThemeContext";
import { AddNoteModal, ConfirmActionModal, DailySetupModal, ExitDetectionModal, LunchModal, PauseKindModal } from "../modals";
import { Input, ModalShell } from "../ui";

export type TodayModalKind =
  | null
  | "SETUP_START"
  | "SETUP_TRANSIT"
  | "LUNCH_CLOSE_DAY"
  | "LUNCH_CLOSE_EXIT"
  | "LUNCH_DONE_DAY"
  | "LUNCH_DONE_EXIT"
  | "LUNCH_SUPERVISOR"
  | "EXIT"
  | "PAUSE"
  | "CANCEL_TRANSFER"
  | "NOTE"
  | "CANCEL_DAY"
  | "EXTEND"
  | "TRUST";

interface TodayModalsProps {
  modal: TodayModalKind;
  setModal: (m: TodayModalKind) => void;
  state: DualTrackerState;
  nowMs: number;
  active: SessionRecord | null;
  target: Site | null;
  sites: Site[];
  company: CompanyPolicy;
  summary: { netMinutes: number; grossEstimate: number };
  dayLunch: { minutes: number; startAtMs: number | null; endAtMs: number | null } | null;
  lunchPrompt: string;
  lunchUsedToday: boolean;
  exitDeadline: { data: { sessionId: number; deadlineMs: number } | null | undefined };
  exitReopened: boolean;
  busy: boolean;
  cancelNote: string;
  setCancelNote: (v: string) => void;
  run: (intent: any, onOk?: () => void) => Promise<unknown>;
  onQuickCreate: (draft: SiteDraft) => Promise<Site | null>;
  showToast: (title: string, tone: "info" | "success" | "warning" | "error") => void;
}

/** Conjunto de modales operativos de la pantalla Hoy. */
export function TodayModals({
  modal,
  setModal,
  state,
  nowMs,
  active,
  target,
  sites,
  company,
  summary,
  dayLunch,
  lunchPrompt,
  lunchUsedToday,
  exitDeadline,
  exitReopened,
  busy,
  cancelNote,
  setCancelNote,
  run,
  onQuickCreate,
  showToast,
}: TodayModalsProps) {
  useLanguage();
  const { colors } = useTheme();
  return (
    <>
      <DailySetupModal
        visible={modal === "SETUP_START" || modal === "SETUP_TRANSIT"}
        mode={modal === "SETUP_TRANSIT" ? "transit" : "start"}
        sites={sites}
        excludeSiteId={modal === "SETUP_TRANSIT" ? target?.id ?? null : null}
        busy={busy}
        onCancel={() => setModal(null)}
        onConfirm={(siteId) =>
          void run(modal === "SETUP_TRANSIT" ? { type: "START_TRANSFER", toSiteId: siteId } : { type: "START_DAY", siteId }, () => setModal(null))
        }
        onQuickCreate={onQuickCreate}
      />

      <LunchModal
        visible={modal === "LUNCH_CLOSE_DAY" || modal === "LUNCH_CLOSE_EXIT"}
        mode="close"
        requireSwipe
        busy={busy}
        askStartTime={selectActiveCrossesWorkday(state, nowMs)}
        sessionStartMs={active ? (active.actualStartAtMs ?? active.declaredStartAtMs) : undefined}
        sessionEndMs={
          active?.domainStatus === "SALIDA" && active.bookkeeping.firstExitAtMs ? active.bookkeeping.firstExitAtMs : nowMs
        }
        netMinutes={summary.netMinutes}
        grossEstimate={summary.grossEstimate}
        onCancel={() => setModal(null)}
        onConfirm={(minutes, startHHmm) => {
          // "HH:mm" → primer instante ≥ inicio de la jornada con esa hora de pared (§5.3).
          const parts = startHHmm ? startHHmm.split(":") : [];
          const h = parts.length === 2 ? Number(parts[0]) : NaN;
          const m = parts.length === 2 ? Number(parts[1]) : NaN;
          const validClock = Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59;
          const base = active ? active.actualStartAtMs ?? active.declaredStartAtMs : nowMs;
          const lunchStartAtMs = validClock ? wallMinutesOnOrAfter(base, h * 60 + m) : null;
          void run(
            modal === "LUNCH_CLOSE_EXIT"
              ? { type: "CONFIRM_EXIT", lunchDeductedMinutes: minutes, lunchStartAtMs }
              : { type: "CLOSE_DAY", lunchDeductedMinutes: minutes, lunchStartAtMs },
            () => {
              setModal(null);
              showToast(minutes && minutes > 0 ? t("today.lunchDeducted", { minutes }) : t("today.lunchNone"), "info");
            },
          );
        }}
      />

      <LunchModal
        visible={modal === "LUNCH_SUPERVISOR"}
        mode="supervisor"
        busy={busy}
        elapsed={formatDuration(selectLunchElapsedMs(state, nowMs))}
        onCancel={() => setModal(null)}
        onResume={() => void run({ type: "RESUME" }, () => setModal(null))}
        onFinish={() => setModal(lunchPrompt === "I2" ? "LUNCH_DONE_DAY" : "LUNCH_CLOSE_DAY")}
      />

      <LunchModal
        visible={modal === "LUNCH_DONE_DAY" || modal === "LUNCH_DONE_EXIT"}
        mode="done"
        requireSwipe
        busy={busy}
        minutes={dayLunch?.minutes ?? 0}
        startLabel={formatTime(dayLunch?.startAtMs ?? null)}
        endLabel={formatTime(dayLunch?.endAtMs ?? null)}
        onCancel={() => setModal(null)}
        onConfirm={() => {
          const fromExit = modal === "LUNCH_DONE_EXIT";
          void run(fromExit ? { type: "CONFIRM_EXIT" } : { type: "CLOSE_DAY" }, () => setModal(null));
        }}
      />

      <ModalShell
        visible={modal === "CANCEL_TRANSFER"}
        testID="cancel-transfer"
        title={t("modals.cancelTransferTitle")}
        description={t("modals.cancelTransferBody")}
        onClose={() => {
          setModal(null);
          setCancelNote("");
        }}
        showCloseButton={false}
        secondaryAction={{
          label: t("common.cancel"),
          onPress: () => {
            setModal(null);
            setCancelNote("");
          },
        }}
        primaryAction={{
          label: t("cta.cancelTransfer"),
          loading: busy,
          onPress: () =>
            void run({ type: "CANCEL_TRANSFER", note: cancelNote.trim() || null }, () => {
              setModal(null);
              setCancelNote("");
            }),
        }}
      >
        <Input label={t("modals.cancelTransferNote")} value={cancelNote} onChangeText={setCancelNote} placeholder={t("modals.cancelTransferPlaceholder")} />
      </ModalShell>

      <AddNoteModal
        visible={modal === "NOTE"}
        title={t("today.quickNote")}
        busy={busy}
        onCancel={() => setModal(null)}
        onSave={(note) => {
          if (!active) return;
          void run({ type: "ADD_NOTE", sessionId: active.id, note }, () => setModal(null));
        }}
      />

      <ConfirmActionModal
        visible={modal === "CANCEL_DAY"}
        title={t("today.cancelDayTitle")}
        description={t("today.cancelDayBody")}
        confirmLabel={t("today.cancelDayConfirm")}
        cancelLabel={t("common.back")}
        requireSwipe
        busy={busy}
        onCancel={() => setModal(null)}
        onConfirm={() => void run({ type: "CANCEL_DAY" }, () => setModal(null))}
      />

      <ConfirmActionModal
        visible={modal === "EXTEND"}
        title={t("today.extendTitle")}
        description={t(legalFlags(company).caDoubleTime ? "today.extendBodyDoubleTime" : "today.extendBody")}
        confirmLabel={t("today.keepWorking")}
        cancelLabel={t("common.back")}
        tone="warning"
        busy={busy}
        onCancel={() => setModal(null)}
        onConfirm={() => void run({ type: "EXTEND_SHIFT" }, () => setModal(null))}
      />

      <PauseKindModal
        visible={modal === "PAUSE"}
        busy={busy}
        lunchUsed={lunchUsedToday}
        onCancel={() => setModal(null)}
        onLunch={() => void run({ type: "START_LUNCH" }, () => setModal(null))}
        onRest={() => void run({ type: "START_REST" }, () => setModal(null))}
      />
      <ModalShell
        visible={modal === "TRUST"}
        title={t("today.howItWorks")}
        onClose={() => setModal(null)}
        primaryAction={{ label: t("common.ok"), onPress: () => setModal(null) }}
      >
        <Text style={{ color: colors.text.primary }}>{t("today.trustFull", { minutes: Math.round(company.exitDecisionWindowMs / 60_000) })}</Text>
      </ModalShell>
      <ExitDetectionModal
        visible={modal === "EXIT"}
        firstExitTime={formatTime(active?.bookkeeping.firstExitAtMs ?? null)}
        siteName={target?.alias ?? ""}
        recheckTime={formatTime(
          // H-17: el plazo real es el que guardó TaskOrchestrator (ahora + exitDecisionWindowMs).
          exitDeadline.data != null && exitDeadline.data.sessionId === active?.id
            ? exitDeadline.data.deadlineMs
            : (active?.bookkeeping.firstExitAtMs ?? nowMs) + company.exitDecisionWindowMs,
        )}
        reopened={exitReopened}
        busy={busy}
        onStay={() => void run({ type: "STAY_WORKING" }, () => setModal(null))}
        onTransfer={() => setModal("SETUP_TRANSIT")}
        onCloseDay={() => setModal(lunchPrompt === "I2" ? "LUNCH_DONE_EXIT" : "LUNCH_CLOSE_EXIT")}
        onDismiss={() => setModal(null)}
      />
    </>
  );
}
