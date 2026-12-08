/**
 * session/[id].tsx — Detalle de sesión (Producto §5.9). REDISEÑO.
 * Qué se declaró, qué confirmó el GPS, qué se editó y cómo se pagó:
 * alias + IntegrityBadge, totales, líneas laborales (policyId visible),
 * SessionTimeline alimentado por LedgerEntry (no hitos en duro), bloque
 * espacial → trace, «Ver auditoría» → /session/[id]/audit (PR3), notas y
 * footer Editar | Eliminar.
 * Intenciones: PATCH_SESSION, DELETE_SESSION, ADD_NOTE, OPEN_TRACE.
 * Sesión eliminada → banner "Eliminada" y solo lectura.
 */
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ArrivalMark } from "../../src/components/brand/ArrivalMark";
import { Button, DetailRow, GroupedCard, IntegrityBadge, LoadingState, NotFoundState, PrimaryButton, SAFE_EDGES, ScreenContainer, ScreenScroll, SessionTimeline, VmacSheet, ledgerToTimeline } from "../../src/components/ui";
import { AlertCenter } from "../../src/components/ui/AlertCenter";
import { HeaderActions } from "../../src/components/support/HelpButton";
import { ScreenTips } from "../../src/components/support/ScreenTips";
import { AddNoteModal, DeleteSessionModal, EditSessionModal } from "../../src/components/modals";
import { OrphanReviewCard, ScreenStatusBanner } from "../../src/components/blocks";
import { TOKENS, FONT, ICON } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import type { LedgerEntry } from "../../src/core/contracts";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useQuery, useWorkTracker } from "../../src/core/hooks";
import {
  formatCents,
  formatHundredths,
  formatPayRateLine,
  minutesToHundredths,
  moneyCents,
  selectAdmin,
  selectCertification,
  selectComputedSessions,
  selectIsAdminUnlocked,
  selectIsHydrated,
  selectSealedPacksForSession,
  selectSessionById,
  selectSettings,
  trimDisplayNote,
} from "../../src/core/selectors";
import { t, tLineKind , useLanguage } from "../../src/i18n";
import { tLedgerIntent, tPolicyName } from "../../src/i18n/labels";
import { formatCurrency, formatDate, formatTime, formatUiDecimal } from "../../src/utils/dateUtils";

function ledgerLabel(e: LedgerEntry): string {
  return tLedgerIntent(e.intent);
}

export default function SessionDetailScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const [vmac, setVmac] = useState(false);
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const { state, emit, queries } = useWorkTracker();
  const nowMs = useClock(30_000);
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();
  const [modal, setModal] = useState<null | "EDIT" | "DELETE" | "NOTE">(null);
  const { busy, run: guard } = useBusyAction();

  const session = Number.isFinite(sessionId) ? selectSessionById(state, sessionId) : null;
  const settings = selectSettings(state);
  const admin = selectAdmin(state);
  const adminLocked = admin.hasPin && !selectIsAdminUnlocked(state, nowMs);
  const updatedAt = session?.bookkeeping.updatedAtMs ?? 0;
  const ledger = useQuery(() => queries.loadSessionLedger(sessionId), [sessionId, updatedAt], ["ledger"]);
  const trace = useQuery(() => queries.loadTrace(sessionId), [sessionId, updatedAt], ["trace"]);
  const lines = useQuery(() => (session ? queries.sessionLines(session) : Promise.resolve([])), [sessionId, updatedAt], ["sessions", "settings"]);

  if (!selectIsHydrated(state)) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }
  if (!session) {
    return (
      <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
        <NotFoundState title={t("session.notFound")} onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/history"))} />
      </ScreenScroll>
    );
  }

  const computed = selectComputedSessions(state, nowMs, [session])[0];
  const cert = selectCertification(state, session);
  const deleted = session.bookkeeping.isDeleted;
  const start = session.actualStartAtMs ?? session.declaredStartAtMs;
  const lineRows = lines.data ?? [];
  const paidMinutes = lineRows.filter((l) => !l.kind.endsWith("DEDUCTION")).reduce((a, l) => a + l.minutes, 0);
  const paidCents = lineRows.reduce((a, l) => a + moneyCents(l.minutes, l.rate), 0);
  const useLines = lineRows.length > 0;
  const zeroDuration = session.domainStatus === "CERRADA" && session.endAtMs != null && Math.round((session.endAtMs - start) / 60000) <= 0;
  const note = session.bookkeeping.manualNote ? trimDisplayNote(session.bookkeeping.manualNote) : "";
  const facts = trace.data ?? [];
  const hasTrace = facts.some((f) => f.type === "BREADCRUMB");
  const hasEnter = facts.some((f) => f.type === "ENTER" && f.reliable);
  // HH-5: ADD_NOTE y MANUAL_PATCH sustituyen la nota; los modales lo avisan.
  const currentNote = session.bookkeeping.manualNote ? (cert.unreadable.includes("note") ? t("fieldCrypto.unreadableNote") : note) : undefined;
  // HH-7: periodo ya exportado → aviso (no bloqueo); Reportes permite volver a sellar.
  const sealedWarning = selectSealedPacksForSession(state, session, nowMs).length > 0 ? t("modals.sealedPeriodWarning") : undefined;
  // HH-20: una jornada cancelada no es una «Jornada cerrada».
  const stateLabel = session.bookkeeping.cancelled ? t("history.cancelled") : t(`states.${session.domainStatus}.label`);

  const run = (intent: Parameters<typeof emit>[0]) =>
    guard(async () => {
      const res = await emit(intent);
      if (res.ok) setModal(null);
      return res;
    });

  // P1: banners de estado en un solo AlertCenter (1 + +N), no apilados.
  const alerts: React.ComponentProps<typeof AlertCenter>["alerts"] = [];
  if (ledger.error || trace.error || lines.error) {
    alerts.push({
      key: "queryError",
      message: t("common.loadError"),
      tone: "danger",
      onPress: () => {
        if (ledger.error) ledger.reload();
        if (trace.error) trace.reload();
        if (lines.error) lines.reload();
      },
    });
  }
  if (deleted) {
    alerts.push({ key: "deleted", message: t("session.deletedBanner"), tone: "warning" });
  } else {
    if (session.domainStatus === "CUARENTENA") {
      alerts.push({ key: "quarantine", message: t("session.quarantineNotice"), tone: "danger" });
    }
    if (session.bookkeeping.integrityReason !== "ORPHAN_SESSION" && session.integrityClass === "CONFLICT") {
      alerts.push({ key: "conflict", message: t("today.conflictBanner"), tone: "danger", onPress: () => router.push("/system/conflict") });
    }
  }

  return (
    <ScreenScroll
      edges={SAFE_EDGES.stack}
      refreshControl={refreshControl}
      footer={
        !deleted ? (
          <View style={styles.footer}>
            <PrimaryButton label={t("common.edit")} style={styles.flex} onPress={() => setModal("EDIT")} />
            <Button label={t("common.delete")} variant="danger" style={styles.flex} disabled={session.domainStatus !== "CERRADA"} onPress={() => setModal("DELETE")} />
          </View>
        ) : null
      }
    >
      <Stack.Screen options={{ title: formatDate(start), headerRight: () => <HeaderActions screen="session" /> }} />
        <ScreenTips screen="session" sessionState={session.domainStatus} siteCount={0} batteryRestricted={false} provisionalSeal={false} hasSplitRow={false} hasZeroOmitted={false} />
        {alerts.length > 0 ? <AlertCenter alerts={alerts} /> : null}
        {session.bookkeeping.integrityReason === "ORPHAN_SESSION" && !deleted ? (
          <OrphanReviewCard
            startMs={start}
            nowMs={nowMs}
            busy={busy}
            fixedLunchMinutes={session.lunch.startAtMs == null ? session.lunch.deductedMinutes : null}
            onContinue={() => void run({ type: "CONTINUE_ORPHAN" })}
            onConfirm={(endAtMs, note) => void run({ type: "CONFIRM_ORPHAN_END", endAtMs, note })}
          />
        ) : null}

        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text.primary }]} numberOfLines={2}>
            {computed.siteLabel || computed.site?.alias || t("today.noDestination")}
          </Text>
          <IntegrityBadge integrity={session.integrityClass} blocked={cert.blocked} />
        </View>
        <Pressable onPress={() => setVmac(true)} accessibilityRole="button" accessibilityLabel={t("vmac.open")} style={styles.vmac}>
          <Ionicons name="information-circle-outline" size={ICON.sm} color={colors.goldText} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={[styles.vmacText, { color: colors.goldText }]}>{t("vmac.mark")}</Text>
        </Pressable>
        {cert.blocked ? <Text style={[styles.caption, { color: colors.statusText.warning }]}>{t("integrity.blockedDetail")}</Text> : null}
        <View style={styles.stateLine}>
          {session.domainStatus === "ACTIVA" ? <ArrivalMark size={ICON.lg} decorative /> : null}
          <Text style={[styles.caption, styles.stateCaption, FONT.tabularNums, { color: colors.text.secondary }]}>
            {formatTime(start)} – {session.endAtMs ? formatTime(session.endAtMs) : "…"} · {stateLabel}
          </Text>
        </View>
        {zeroDuration ? <Text style={[styles.caption, { color: colors.statusText.warning }]}>{t("history.zeroDuration")}</Text> : null}

        <GroupedCard>
          <DetailRow
            icon="time-outline"
            iconTone="neutral"
            title={t("today.netHours")}
            value={
              useLines
                ? formatUiDecimal(`${formatHundredths(minutesToHundredths(paidMinutes))} ${t("common.hours")}`)
                : computed.preview
                  ? formatUiDecimal(`${formatHundredths(minutesToHundredths(computed.preview.netMinutes))} ${t("common.hours")}`)
                  : "—"
            }
          />
          <DetailRow
            icon="cash-outline"
            iconTone="primary"
            title={t("today.estimate")}
            value={useLines ? formatCents(paidCents) : computed.preview ? formatCurrency(computed.preview.grossEstimate) : "—"}
            valueTone="primary"
          />
        </GroupedCard>

        <GroupedCard
          title={t("session.lines")}
          footer={
            <Text style={[styles.policy, { color: colors.text.muted }]}>
              {t("session.policy")}: {tPolicyName(session.policyId)}
            </Text>
          }
        >
          {lines.loading ? (
            <View style={styles.innerPad}>
              <LoadingState message={t("common.loading")} />
            </View>
          ) : lineRows.length === 0 ? (
            <DetailRow icon="receipt-outline" iconTone="neutral" title={t("common.noData")} />
          ) : (
            lineRows.map((l, i) => (
              <DetailRow
                key={`${l.dateString}-${l.kind}-${i}`}
                icon="receipt-outline"
                iconTone="neutral"
                title={`${l.dateString} · ${tLineKind(l.kind)}`}
                subtitle={formatPayRateLine(l.minutes, l.rate)}
                value={formatCurrency(l.amount)}
              />
            ))
          )}
        </GroupedCard>

        <SessionTimeline
          title={t("session.timeline")}
          loading={ledger.loading}
          emptyText={t("common.noData")}
          events={ledgerToTimeline(ledger.data ?? [], ledgerLabel)}
        />

        <GroupedCard>
          <DetailRow
            testID="session-audit-link"
            icon="list-outline"
            iconTone="primary"
            title={t("audit.open")}
            chevron
            onPress={() => router.push(`/session/${session.id}/audit`)}
          />
          <DetailRow
            icon="map-outline"
            iconTone="info"
            title={t("session.viewTrace")}
            subtitle={hasTrace ? t("session.spatialTrace") : hasEnter ? t("session.spatialValidated") : facts.length > 0 ? t("session.spatialTrace") : t("session.spatialNone")}
            chevron
            onPress={() => router.push(`/session/${session.id}/trace`)}
          />
        </GroupedCard>

        <GroupedCard title={t("session.notes")}>
          <View style={styles.innerPad}>
            <Text style={{ color: session.bookkeeping.manualNote ? colors.text.primary : colors.text.muted }}>
              {cert.unreadable.includes("note") ? t("fieldCrypto.unreadableNote") : note || t("session.noNotes")}
            </Text>
          </View>
          {!deleted ? (
            <DetailRow
              icon="create-outline"
              iconTone="primary"
              title={t("session.addNote")}
              chevron
              onPress={() => setModal("NOTE")}
            />
          ) : null}
        </GroupedCard>
      {/* Eliminar solo en sesiones cerradas (interpretación: no se borra una jornada en curso). */}

      <EditSessionModal
        visible={modal === "EDIT"}
        session={session}
        busy={busy}
        rates={{ hourlyRate: settings.profile.hourlyRate, overtimeMultiplier: settings.company.overtimeMultiplier }}
        company={settings.company}
        nowMs={nowMs}
        onCancel={() => setModal(null)}
        checkOverlap={queries.checkOverlap}
        currentNote={currentNote}
        sealedWarning={sealedWarning}
        onSave={(p) => void run({ type: "PATCH_SESSION", sessionId: session.id, declaredStartAtMs: p.declaredStartAtMs, endAtMs: p.endAtMs, note: p.note })}
      />
      <DeleteSessionModal
        visible={modal === "DELETE"}
        busy={busy}
        adminLocked={adminLocked}
        biometricEnabled={settings.device.biometricAdminEnabled === true}
        onUnlockPin={async (pin) => {
          const res = await emit({ type: "UNLOCK_ADMIN", pin });
          return res.ok;
        }}
        onUnlockBiometric={async () => {
          const res = await emit({ type: "UNLOCK_ADMIN_BIOMETRIC" });
          return res.ok;
        }}
        sealedWarning={sealedWarning}
        onCancel={() => setModal(null)}
        onConfirm={() => void run({ type: "DELETE_SESSION", sessionId: session.id })}
      />
      <VmacSheet visible={vmac} onClose={() => setVmac(false)} />
      <AddNoteModal
        visible={modal === "NOTE"}
        title={t("modals.noteTitle")}
        busy={busy}
        currentNote={currentNote}
        onCancel={() => setModal(null)}
        onSave={(note) => void run({ type: "ADD_NOTE", sessionId: session.id, note })}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: TOKENS.spacing.md },
  title: { ...FONT.h2, flex: 1 },
  caption: { ...FONT.caption },
  stateLine: { flexDirection: "row", alignItems: "center", gap: TOKENS.spacing.sm },
  stateCaption: { flex: 1 },
  innerPad: { paddingHorizontal: TOKENS.spacing.md, paddingVertical: TOKENS.spacing.md },
  policy: { ...FONT.caption },
  vmac: { minHeight: TOKENS.layout.minTouchTarget, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: TOKENS.spacing.xs },
  vmacText: { ...FONT.label },
  footer: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.md },
  flex: { flex: 1 },
});
