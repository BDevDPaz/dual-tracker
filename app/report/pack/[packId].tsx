/**
 * report/pack/[packId].tsx — Paquete de evidencia (Producto §5.13). NUEVO.
 * Hash del manifiesto (para que empleado y empleador lo comparen), fecha de
 * sellado, archivos incluidos, sesiones incluidas y compartir PDF empleado /
 * empleador. Sin "regenerar con otras reglas": un pack sellado no muta. Si al
 * pack le faltan los PDF (copia restaurada), «Volver a emitir» crea uno nuevo.
 * «Ver estado de nómina» abre la vista previa del periodo (/report/[periodId]).
 * D4 (Solicitud 8): si este pack no es el último de su periodo, compartir pide
 * confirmación (ShareNotLatestModal); si lo es, se comparte directo.
 */
import { useState } from "react";
import { Pressable, Text, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, Card, DetailRow, GroupedCard, NotFoundState, SAFE_EDGES, ScreenContainer, ScreenScroll, SealAnimation, Section, StatusPill } from "../../../src/components/ui";
import { BackupAdviceCard, ScreenStatusBanner } from "../../../src/components/blocks";
import { TOKENS, FONT } from "../../../src/constants/theme";
import { useTheme } from "../../../src/context/ThemeContext";
import { useAutoRefresh, useBusyAction, usePullToRefresh, useQuery, useWorkTracker } from "../../../src/core/hooks";
import { selectCalendarHistory, selectLatestPackForPeriod, selectPackById, selectPackShared, selectPackTermsFrozen, selectSessionPortion } from "../../../src/core/selectors";
import { ShareNotLatestModal, type PendingNotLatestShare, type ShareTarget } from "../../../src/components/modals/ShareNotLatestModal";
import type { EvidencePack } from "../../../src/core/contracts";
import { t , useLanguage } from "../../../src/i18n";
import { tPackFileRole, tPolicyName } from "../../../src/i18n/labels";
import { formatCurrency, formatDate, formatDateTime, formatRange, weekPeriodId } from "../../../src/utils/dateUtils";

export default function PackScreen() {
  useLanguage();
  const { colors } = useTheme();
  const router = useRouter();
  const { packId, sealed } = useLocalSearchParams<{ packId: string; sealed?: string }>();
  const [showSeal, setShowSeal] = useState(sealed === "1");
  const [annexLedger, setAnnexLedger] = useState(false);
  const [annexEnterExit, setAnnexEnterExit] = useState(false);
  const { busy: sharing, run: share } = useBusyAction();
  const { busy: reissuing, run: runReissue } = useBusyAction();
  const [pendingShare, setPendingShare] = useState<PendingNotLatestShare | null>(null);
  const [verification, setVerification] = useState<Awaited<ReturnType<typeof queries.verifyPack>> | null>(null);
  const [verifying, setVerifying] = useState(false);
  const id = String(packId ?? "");
  const { state, emit, queries } = useWorkTracker();
  const { refreshControl } = usePullToRefresh({ safeArea: "edge" });
  useAutoRefresh();
  const cached = selectPackById(state, id);
  const loaded = useQuery(() => (cached ? Promise.resolve(cached) : queries.loadPack(id)), [id, cached], ["packs"]);
  const pack = cached ?? loaded.data;
  const sessions = useQuery(() => (pack ? queries.packSessions(pack) : Promise.resolve([])), [pack?.id], ["sessions"]);

  if (!pack && loaded.loading) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }
  if (!pack && loaded.error) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScreenStatusBanner status="error" message={t("common.loadError")} onPress={loaded.reload} />
      </ScreenContainer>
    );
  }
  if (!pack) {
    return (
      <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
        <NotFoundState title={t("report.notFound")} onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/reports"))} />
      </ScreenScroll>
    );
  }
  const m = pack.manifest;
  const shared = selectPackShared(state, pack.id);
  const premium = (m.documentVersion ?? 1) >= 2;
  // RR-2: tras restaurar una copia en otro teléfono el pack no trae sus PDF.
  // La salida es la reemisión (pack nuevo, asiento PACK_REISSUED), con el mismo
  // criterio de certificación que este pack.
  const pdfMissing = !pack.employeePdfUri || !pack.employerPdfUri;
  /** Anexos del pack que se comparte (solo documento v2+). */
  const annexFor = (p: EvidencePack) => ((p.manifest.documentVersion ?? 1) >= 2 ? { annexLedger, annexEnterExit } : {});
  const emitShare = (target: ShareTarget, p: EvidencePack, confirmNotLatest: boolean) =>
    emit({ type: target === "employee" ? "SHARE_EMPLOYEE" : "SHARE_EMPLOYER", packId: p.id, ...annexFor(p), ...(confirmNotLatest ? { confirmNotLatest: true } : {}) });
  /** D4: el último del periodo se comparte directo; si hay uno más nuevo, aviso. */
  const requestShare = (target: ShareTarget) => {
    const newest = selectLatestPackForPeriod(state, m.periodStart, m.periodEnd);
    if (!newest || newest.id === pack.id) return void share(() => emitShare(target, pack, false));
    setPendingShare({ target, chosen: pack, latest: newest });
  };
  const shareFromNotice = (pending: PendingNotLatestShare, which: "chosen" | "latest") =>
    void share(async () => {
      const res = which === "chosen" ? await emitShare(pending.target, pending.chosen, true) : await emitShare(pending.target, pending.latest, false);
      setPendingShare(null);
      return res;
    });
  const runVerify = async () => {
    setVerifying(true);
    try {
      setVerification(await queries.verifyPack(pack));
    } finally {
      setVerifying(false);
    }
  };
  const reissue = () =>
    runReissue(async () => {
      const res = await emit({ type: "SEAL_PACK", periodStart: m.periodStart, periodEnd: m.periodEnd, allowUncertified: !m.certified, reissue: true });
      const next = res.ok ? (res.data as { id?: unknown } | undefined) : undefined;
      if (next && typeof next.id === "string") router.replace({ pathname: "/report/pack/[packId]", params: { packId: next.id, sealed: "1" } });
      return res;
    });

  return (
    <View style={styles.root}>
    <SealAnimation visible={showSeal} onDone={() => setShowSeal(false)} />
    <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
      {sessions.error ? <ScreenStatusBanner status="error" message={t("common.loadError")} onPress={sessions.reload} /> : null}
      {!m.certified ? <ScreenStatusBanner status="conflict" message={t("report.uncertified")} /> : null}
      {m.sealedAtMs <= m.periodEnd ? <ScreenStatusBanner status="degraded" message={t("reports.packEarly")} /> : null}
      {m.sealWarnings?.length ? <ScreenStatusBanner status="degraded" message={t("fieldCrypto.sealWarning")} /> : null}
      {!selectPackTermsFrozen(pack) ? <ScreenStatusBanner status="degraded" message={t("report.termsNotFrozen")} /> : null}
      <Card style={styles.card}>
        <Text style={[styles.label, { color: colors.text.secondary }]}>{t("report.hash")}</Text>
        <Text selectable style={[styles.hash, { color: colors.primary }]}>
          {m.packHash}
        </Text>
        <Text style={[styles.caption, { color: colors.text.muted }]}>{t("report.hashHint")}</Text>
      </Card>
      <GroupedCard>
        <DetailRow icon="calendar-outline" iconTone="neutral" title={t("report.sealedAt")} value={formatDateTime(m.sealedAtMs)} />
        <DetailRow icon="today-outline" iconTone="info" title={t("reports.title")} value={formatRange(m.periodStart, m.periodEnd)} />
        <DetailRow icon="briefcase-outline" iconTone="neutral" title={t("session.policy")} value={tPolicyName(m.policyId)} />
        <DetailRow icon="cash-outline" iconTone="primary" title={t("reports.total")} value={formatCurrency(pack.statement.grossEstimate)} valueTone="primary" />
        <DetailRow
          icon={m.certified ? "shield-checkmark-outline" : "alert-circle-outline"}
          iconTone={m.certified ? "success" : "warning"}
          title={t("reports.integrity")}
          value={t(m.certified ? "report.certified" : "report.uncertified")}
          valueTone={m.certified ? "success" : "warning"}
        />
      </GroupedCard>

      <GroupedCard title={t("report.files")}>
        {m.files.map((f) => (
          <DetailRow key={f.name} icon="document-outline" iconTone="neutral" title={tPackFileRole(f.role)} value={f.name} mono />
        ))}
      </GroupedCard>

      <GroupedCard title={`${t("report.sessions")} (${m.sessionIds.length})`}>
        {(sessions.data ?? []).map((s) => {
          const slice = selectSessionPortion(state, m.policyId, m.periodStart, m.periodEnd, s, m.sealedAtMs);
          const when = slice ? formatDate(slice.displayStartMs) : s.bookkeeping.dateString;
          const cont =
            slice?.continuesFromMs != null
              ? ` · ${t("history.continuesFrom", { date: formatDate(slice.continuesFromMs) })}`
              : slice?.continuesUntilMs != null
                ? ` · ${t("history.continuesUntil", { date: formatDate(slice.continuesUntilMs) })}`
                : "";
          const tone = s.integrityClass === "VALID" ? "success" : s.integrityClass === "CONFLICT" ? "danger" : "warning";
          return (
            <DetailRow
              key={s.id}
              icon={s.integrityClass === "VALID" ? "checkmark-circle-outline" : "alert-circle-outline"}
              iconTone={tone}
              title={`#${s.id} · ${when}${cont}`}
              value={t(`integrity.${s.integrityClass}`)}
              valueTone={tone}
            />
          );
        })}
      </GroupedCard>

      {premium ? (
        <Section title={t("report.annexTitle")}>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: annexLedger }}
            accessibilityLabel={t("report.annexLedger")}
            onPress={() => setAnnexLedger((v) => !v)}
            style={styles.switchRow}
          >
            <Text style={{ color: colors.text.primary }}>{t("report.annexLedger")}</Text>
            <StatusPill tone={annexLedger ? "success" : "neutral"} label={t(annexLedger ? "report.annexOn" : "report.annexOff")} />
          </Pressable>
          <Text style={[styles.caption, { color: colors.text.muted }]}>{t("report.annexLedgerHint")}</Text>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: annexEnterExit }}
            accessibilityLabel={t("report.annexEnterExit")}
            onPress={() => setAnnexEnterExit((v) => !v)}
            style={styles.switchRow}
          >
            <Text style={{ color: colors.text.primary }}>{t("report.annexEnterExit")}</Text>
            <StatusPill tone={annexEnterExit ? "success" : "neutral"} label={t(annexEnterExit ? "report.annexOn" : "report.annexOff")} />
          </Pressable>
          <Text style={[styles.caption, { color: colors.text.muted }]}>{t("report.annexEnterExitHint")}</Text>
        </Section>
      ) : null}

      {!shared ? <BackupAdviceCard /> : null}
      <Button
        testID="pack-verify"
        label={t("report.verifyPack")}
        variant="ghost"
        iconName="shield-checkmark-outline"
        disabled={verifying}
        isLoading={verifying}
        onPress={() => void runVerify()}
      />
      {verification ? (
        <View testID="pack-verify-result">
          <ScreenStatusBanner
            status={verification.valid ? "ready" : "conflict"}
          message={
            verification.valid
              ? t("report.verifyValid", { scheme: verification.scheme })
              : t("report.verifyInvalid", { failures: verification.failures.join(", ") })
            }
          />
        </View>
      ) : null}
      <Button
        testID="pack-view-statement"
        label={t("reports.viewStatement")}
        variant="ghost"
        iconName="eye-outline"
        onPress={() => router.push(`/report/${weekPeriodId(m.periodStart, selectCalendarHistory(state))}`)}
      />
      {pdfMissing ? (
        <>
          <ScreenStatusBanner status="degraded" message={t("report.pdfMissing")} />
          <Button
            testID="pack-reissue"
            label={t("report.reissue")}
            iconName="refresh-outline"
            disabled={reissuing}
            isLoading={reissuing}
            onPress={() => void reissue()}
          />
        </>
      ) : null}
      <Button
        testID="pack-share-employee"
        label={t("reports.shareEmployee")}
        iconName="share-outline"
        disabled={sharing || pdfMissing}
        isLoading={sharing}
        onPress={() => requestShare("employee")}
      />
      <Button
        testID="pack-share-employer"
        label={t("reports.shareEmployer")}
        variant="secondary"
        iconName="briefcase-outline"
        disabled={sharing || pdfMissing}
        onPress={() => requestShare("employer")}
      />
    </ScreenScroll>
    <ShareNotLatestModal
      pending={pendingShare}
      busy={sharing}
      onShareThis={(pending) => shareFromNotice(pending, "chosen")}
      onShareLatest={(pending) => shareFromNotice(pending, "latest")}
      onCancel={() => setPendingShare(null)}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.xs },
  label: { ...FONT.label },
  hash: { ...FONT.caption, ...FONT.mono },
  caption: { ...FONT.caption },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: TOKENS.spacing.sm, minHeight: TOKENS.layout.minTouchTarget },
});
