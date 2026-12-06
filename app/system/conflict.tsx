/**
 * system/conflict.tsx — Resolución de CONFLICT (Producto §5.16). NUEVO.
 * Por cada sesión por revisar: hecho A (GPS), hecho B (manual/auto),
 * diferencia en minutos e impacto estimado en nómina (selector, no cálculo
 * en vista). Decisiones: Conservar GPS; Aceptar ajuste manual (exige nota);
 * Dividir en dos sesiones si hay solape. Cada decisión es una intención al
 * SessionEngine + asiento nuevo en el ledger. No existe "descartar" sin autor;
 * mientras haya conflictos, el back queda bloqueado.
 * RESOLVE_SPLIT divide la jornada en dos (spec v1.3 §5.4).
 */
import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { ConfirmActionModal } from "../../src/components/modals";
import { Button, Card, DetailRow, EmptyState, GroupedCard, Input, IntegrityBadge, ModalShell, SAFE_EDGES, ScreenScroll } from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useWorkTracker } from "../../src/core/hooks";
import { deferConflictForSession } from "../../src/core/conflictDefer";
import { selectConflictViews, type ConflictView } from "../../src/core/selectors";
import { t , useLanguage } from "../../src/i18n";
import { tReviewReason } from "../../src/i18n/labels";
import { formatCurrency, formatDate, formatTime } from "../../src/utils/dateUtils";

export default function ConflictScreen() {
  useLanguage();
  const router = useRouter();
  const navigation = useNavigation();
  const { state } = useWorkTracker();
  const nowMs = useClock(60_000);
  const { refreshControl } = usePullToRefresh({ safeArea: "edge" });
  useAutoRefresh();
  const views = selectConflictViews(state, nowMs);
  const hasConflicts = views.length > 0;
  const [blockedNotice, setBlockedNotice] = useState(false);
  const allowLeave = useRef(false);

  useEffect(() => {
    const unsub = navigation.addListener("beforeRemove", (e) => {
      if (!hasConflicts || allowLeave.current) return;
      e.preventDefault();
      setBlockedNotice(true);
    });
    return unsub;
  }, [navigation, hasConflicts]);

  const later = () => {
    allowLeave.current = true;
    deferConflictForSession();
    router.replace("/(tabs)");
  };

  if (!hasConflicts) {
    return (
      <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
        <EmptyState title={t("conflict.none")} icon="checkmark-circle-outline" />
        <Button label={t("common.close")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))} />
      </ScreenScroll>
    );
  }

  return (
    <>
      <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
        {views.map((v) => (
          <ConflictCard key={v.session.id} view={v} onOpenSession={() => router.push(`/session/${v.session.id}`)} />
        ))}
        <Button label={t("conflict.later")} variant="ghost" onPress={later} />
      </ScreenScroll>
      <ModalShell
        visible={blockedNotice}
        title={t("conflict.title")}
        description={t("conflict.blockedBack")}
        tone="warning"
        onClose={() => setBlockedNotice(false)}
        primaryAction={{ label: t("common.ok"), onPress: () => setBlockedNotice(false), variant: "primary" }}
      />
    </>
  );
}

function ConflictCard({ view, onOpenSession }: { view: ConflictView; onOpenSession: () => void }) {
  const { colors } = useTheme();
  const { emit } = useWorkTracker();
  const [note, setNote] = useState(view.session.bookkeeping.manualNote ?? "");
  const [pendingAction, setPendingAction] = useState<"KEEP_GPS" | "MANUAL" | "SPLIT" | null>(null);
  const { busy, run: guard } = useBusyAction();
  const chain = useFormFocusChain(FORM_FIELDS.conflictNote);
  const range = (r: { startAtMs: number; endAtMs: number | null } | null) =>
    r ? `${formatTime(r.startAtMs)} – ${r.endAtMs ? formatTime(r.endAtMs) : "…"}` : "—";

  const run = (intent: Parameters<typeof emit>[0]) =>
    guard(async () => {
      const res = await emit(intent);
      if (res.ok) setPendingAction(null);
      return res;
    });

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.text.primary }]}>
          {view.site?.alias ?? t("today.noDestination")} · {formatDate(view.factB.startAtMs)}
        </Text>
        <IntegrityBadge integrity={view.session.integrityClass} blocked={(view.session.bookkeeping.certificationBlockers ?? []).length > 0} />
      </View>
      <Text style={[styles.caption, { color: colors.text.muted }]}>{tReviewReason(view.reason)}</Text>
      <GroupedCard>
        {view.factA !== null ? (
          <DetailRow icon="locate-outline" iconTone="info" title={t("conflict.factA")} value={range(view.factA)} />
        ) : null}
        <DetailRow icon="create-outline" iconTone="warning" title={t("conflict.factB")} value={range(view.factB)} />
        {view.diffMinutes !== null ? (
          <DetailRow
            icon="swap-horizontal-outline"
            iconTone="neutral"
            title={t("conflict.diff")}
            value={`${view.diffMinutes > 0 ? "+" : ""}${view.diffMinutes} ${t("common.minutes")}`}
          />
        ) : null}
        {view.payrollImpact !== null ? (
          <DetailRow
            icon="cash-outline"
            iconTone="primary"
            title={t("conflict.payrollImpact")}
            value={formatCurrency(view.payrollImpact)}
            valueTone="primary"
          />
        ) : null}
        <DetailRow
          icon="open-outline"
          iconTone="primary"
          title={t("cta.reviewSession")}
          chevron
          onPress={onOpenSession}
        />
      </GroupedCard>

      <Input {...chain.props("note")} placeholder={t("conflict.notePlaceholder")} value={note} onChangeText={setNote} multiline />
      <Button label={t("conflict.keepGps")} disabled={busy || !view.factA} onPress={() => setPendingAction("KEEP_GPS")} />
      <Button
        label={t("conflict.acceptManual")}
        variant="secondary"
        disabled={busy || note.trim().length === 0}
        onPress={() => setPendingAction("MANUAL")}
      />
      {view.canSplit ? (
        <Button
          label={t("conflict.split")}
          variant="ghost"
          disabled={busy || note.trim().length === 0}
          onPress={() => setPendingAction("SPLIT")}
        />
      ) : null}
      <ConfirmActionModal
        visible={pendingAction !== null}
        title={pendingAction === "SPLIT" ? t("conflict.splitTitle") : t("conflict.resolveConfirmTitle")}
        description={
          pendingAction === "SPLIT"
            ? t("conflict.splitBody")
            : pendingAction === "KEEP_GPS"
              ? t("conflict.resolveKeepGpsBody")
              : t("conflict.resolveManualBody")
        }
        confirmLabel={
          pendingAction === "SPLIT"
            ? t("conflict.split")
            : pendingAction === "KEEP_GPS"
              ? t("conflict.keepGps")
              : t("conflict.acceptManual")
        }
        tone={pendingAction === "KEEP_GPS" ? "info" : "warning"}
        requireSwipe
        busy={busy}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (!pendingAction) return;
          if (pendingAction === "KEEP_GPS") {
            void run({ type: "RESOLVE_KEEP_GPS", sessionId: view.session.id, note: note.trim() || null });
          } else if (pendingAction === "MANUAL") {
            void run({ type: "RESOLVE_MANUAL", sessionId: view.session.id, note: note.trim() });
          } else {
            void run({ type: "RESOLVE_SPLIT", sessionId: view.session.id, splitAtMs: view.factA?.endAtMs ?? view.factB.startAtMs, note: note.trim() });
          }
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.sm },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: TOKENS.spacing.sm },
  title: { ...FONT.bodyStrong, flex: 1 },
  caption: { ...FONT.caption },
});
