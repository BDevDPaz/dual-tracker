/**
 * (tabs)/index.tsx — Hoy: mando de jornada (Producto §5.7). REDISEÑO.
 * Compone PageHeader, OperationalHeroCard,
 * DailySummaryBlock y la zona de CTAs según getSessionStateUI. Monta
 * DailySetupModal, LunchModal y ExitDetectionModal. No calcula horas: todo
 * sale de selectores; toda mutación es una ViewIntent.
 * D9 (Solicitud 8): en TRASLADO el secundario es «Cerrar jornada» (`cta.closeShift`,
 * OPEN_LUNCH_CLOSE: mismo flujo de almuerzo que ACTIVA, luego CLOSE_DAY).
 * «Cancelar traslado» queda en su modal, abierto con un enlace de Hoy.
 */
import { useEffect, useRef, useState } from "react";
import { Platform, View, Text, StyleSheet, type ScrollView } from "react-native";
import { useRouter } from "expo-router";
import {
  Banner,
  Card,
  Chip,
  DetailRow,
  GroupedCard,
  GpsExceptionCard,
  LiveShiftPanel,
  PageHeader,
  PrimaryButton,
  SAFE_EDGES,
  ScreenScroll,
  EmptyState,
  SessionTimeline,
  filterHumanMilestones,
  ledgerToTimeline,
  selectGpsExceptionKind,
  type GpsExceptionKind,
} from "../../src/components/ui";
import { OrphanReviewCard, ScreenStatusBanner } from "../../src/components/blocks";
import { TodayModals, type TodayModalKind } from "../../src/components/blocks/TodayModals";
import { ScreenTips } from "../../src/components/support/ScreenTips";
import { EXTEND_PROMPT_MS } from "../../src/constants/tasks";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useToast } from "../../src/context/ToastContext";
import { gpsNoticeState } from "../../src/core/monitoringState";
import type { SiteDraft, ViewIntent } from "../../src/core/contracts";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useQuery, useWorkTracker } from "../../src/core/hooks";
import {
  getSessionStateUI,
  selectActiveSession,
  selectDayLunch,
  selectLunchPrompt,
  selectCurrentTargetSite,
  selectHasConflict,
  selectLastSessionToday,
  selectLedgerHealth,
  selectHealth,
  selectCryptoHealth,
  selectSessionState,
  selectSettings,
  selectSiteById,
  selectSites,
  selectSystemHealth,
  selectTodaySummary,
  selectUiRequests,
  sessionSiteLabel,
  type HeroAction,
} from "../../src/core/selectors";
import { t , useLanguage } from "../../src/i18n";
import { tLedgerIntent } from "../../src/i18n/labels";
import { homeBannerSettingsTarget, homeOptionalBanners } from "../../src/onboarding/flow";
import { formatDate, formatTime } from "../../src/utils/dateUtils";

type OpenModal = TodayModalKind;

export default function TodayScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, emit, queries } = useWorkTracker();
  const nowMs = useClock(60_000);
  const scrollRef = useRef<ScrollView | null>(null);
  const { showToast } = useToast();
  const [dismissedGps, setDismissedGps] = useState<GpsExceptionKind | null>(null);
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();
  const [modal, setModal] = useState<OpenModal>(null);
  const [exitReopened, setExitReopened] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const { busy, run: guard } = useBusyAction();

  const sessionState = selectSessionState(state, nowMs);
  const active = selectActiveSession(state);
  // H-6: en una jornada huérfana CLOSE_DAY se rechaza (ORPHAN_REVIEW). Las CTA
  // de cierre llevan a la tarjeta de revisión (CONFIRM_ORPHAN_END) de esta pantalla.
  const orphan = active?.bookkeeping.integrityReason === "ORPHAN_SESSION";
  const ui = orphanUi(getSessionStateUI(sessionState), orphan);
  const company = selectSettings(state).company;
  const dayLunch = selectDayLunch(state, nowMs);
  const lunchUsedToday = dayLunch != null;
  const lunchPrompt = selectLunchPrompt(state, nowMs);
  const lastToday = selectLastSessionToday(state, nowMs);
  const target = selectCurrentTargetSite(state);

  const targetNeedsCoordsWarning = !!active && !!target && (target.targetLat == null || target.targetLon == null);
  const sites = selectSites(state);
  const health = selectSystemHealth(state);
  const healthRaw = selectHealth(state);
  const summary = selectTodaySummary(state, nowMs);
  const hasConflict = selectHasConflict(state);
  const uiRequests = selectUiRequests(state);
  const ledger = selectLedgerHealth(state);
  const crypto = selectCryptoHealth(state);
  const todayLedger = useQuery(
    () => (active ? queries.loadSessionLedger(active.id) : Promise.resolve([])),
    [active?.id],
    ["ledger"],
  );
  const exitDeadline = useQuery(() => queries.exitDecisionDeadline(), [modal === "EXIT", active?.id ?? null, active?.bookkeeping.firstExitAtMs ?? null]);

  // H-5: el banner de cierre automático ya se vio: la clave KV se borra para que
  // no vuelva en el siguiente arranque en frío. Tocarlo lo descarta.
  useEffect(() => {
    if (uiRequests.autoCloseBanner) void emit({ type: "AUTO_CLOSE_BANNER_SEEN" });
  }, [uiRequests.autoCloseBanner, emit]);

  // Peticiones de UI originadas fuera de la vista (notificación de salida, boot en SALIDA).
  useEffect(() => {
    if (uiRequests.openExitModal) {
      setExitReopened(uiRequests.exitReopened === true);
      setModal("EXIT");
    }
    else if (uiRequests.openDailySetup) setModal(uiRequests.openDailySetup === "transit" ? "SETUP_TRANSIT" : "SETUP_START");
    else if (uiRequests.openExtendConfirm) setModal("EXTEND");
    else if (uiRequests.correctSessionId) router.push(`/session/${uiRequests.correctSessionId}`);
    else if (uiRequests.openOrphanReview) {
      // La tarjeta de revisión ya está en Hoy. El aviso solo abre la app.
    } else if (uiRequests.openHealth) router.push("/system/health");
    else if (uiRequests.openMoveSite) {
      const siteId = active?.siteId ?? target?.id ?? null;
      router.push(siteId != null ? `/sites/${siteId}` : "/sites");
    } else return;
    void emit({ type: "CONSUME_UI_REQUEST" });
  }, [uiRequests.openExitModal, uiRequests.exitReopened, uiRequests.openDailySetup, uiRequests.openExtendConfirm, uiRequests.correctSessionId, uiRequests.openOrphanReview, uiRequests.openHealth, uiRequests.openMoveSite, active?.siteId, target?.id, emit, router]);

  // Si el estado deja de ser SALIDA (p. ej. decidido desde la notificación), cerrar el hub.
  useEffect(() => {
    if (modal === "EXIT" && sessionState !== "SALIDA") setModal(null);
  }, [modal, sessionState]);

  const run = (intent: ViewIntent, after?: () => void) =>
    guard(async () => {
      const res = await emit(intent);
      if (res.ok) after?.();
      return res;
    });

  const onHeroAction = (action: HeroAction) => {
    switch (action) {
      case "OPEN_DAILY_SETUP_START":
      case "NEW_DAY":
        return setModal("SETUP_START");
      case "CANCEL_DAY":
        return setModal("CANCEL_DAY");
      case "VIEW_DESTINATION":
        return target ? router.push(`/sites/${target.id}`) : router.push("/sites");
      case "OPEN_LUNCH_CLOSE":
        return setModal(lunchPrompt === "I2" ? "LUNCH_DONE_DAY" : "LUNCH_CLOSE_DAY");
      case "START_LUNCH":
      case "OPEN_PAUSE":
        return setModal("PAUSE");
      case "RESUME":
        return void run({ type: "RESUME" });
      case "OPEN_LUNCH_FINISH":
        return setModal("LUNCH_SUPERVISOR");
      case "VIEW_STATUS":
        return active ? router.push(`/session/${active.id}`) : undefined;
      case "OPEN_EXIT_MODAL":
        return setModal("EXIT");
      case "STAY_WORKING":
        return void run({ type: "STAY_WORKING" });
      case "REVIEW_SESSION":
        return lastToday ? router.push(`/session/${lastToday.id}`) : router.push("/(tabs)/history");
      case "CONFIRM_ARRIVAL":
        return void run({ type: "CONFIRM_ARRIVAL" });
      case "REVIEW_ORPHAN":
        return scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const onQuickCreate = async (draft: SiteDraft) => {
    try {
      const res = await emit({ type: "UPSERT_SITE", site: draft });
      return res.ok ? ((res.data as import("../../src/core/contracts").Site) ?? null) : null;
    } catch {
      return null;
    }
  };

  const noSitesNoSession = sites.length === 0 && !active;
  const visited = summary.visitedSiteIds.map((id) => selectSiteById(state, id)).filter((x) => !!x);
  const visitedCount = visited.length;
  const uncertified = health.degraded || (!!active && active.integrityClass !== "VALID") || !summary.certified;
  const activeGpsAsync = active?.bookkeeping.gpsAsync ?? null;
  const awaitingWorkStart =
    !!active &&
    active.domainStatus === "ESPERANDO" &&
    active.bookkeeping.arrivedAtMs != null &&
    active.actualStartAtMs === null;
  const gpsKind = selectGpsExceptionKind({
    sessionState,
    clockDrift: healthRaw.clockDriftExceeded,
    integrityReason: active?.bookkeeping.integrityReason ?? null,
    gpsAsync: activeGpsAsync,
    gps: gpsNoticeState({
      servicesEnabled: healthRaw.locationServicesEnabled,
      mocked: healthRaw.mockLocation,
      lastFixMs: healthRaw.lastSpatialFactAt,
      nowMs,
      sessionOpen: active !== null,
    }),
    monitoring: healthRaw.monitoringState,
  });

  const shiftStart = active ? (active.actualStartAtMs ?? active.declaredStartAtMs) : null;
  const canExtend =
    !!active &&
    shiftStart !== null &&
    sessionState !== "ESPERANDO" &&
    sessionState !== "CERRADA" &&
    sessionState !== "NO_INICIADA" &&
    nowMs - shiftStart >= EXTEND_PROMPT_MS &&
    active.bookkeeping.compliance?.shiftExtended !== true;
  const canErrand = (sessionState === "ACTIVA" || sessionState === "SALIDA") && !!active;

  const onGpsPrimary = (kind: GpsExceptionKind) => {
    if (kind === "no_show") return onHeroAction("CONFIRM_ARRIVAL");
    if (kind === "zone_exit") return onHeroAction("STAY_WORKING");
    if (kind === "gps_async" && activeGpsAsync) {
      if (activeGpsAsync.kind === "ARRIVAL_PENDING") return onHeroAction("CONFIRM_ARRIVAL");
      setDismissedGps(kind);
      return;
    }
    setDismissedGps(kind);
  };
  const onGpsSecondary = (kind: GpsExceptionKind) => {
    if (kind === "zone_exit") return setModal("EXIT");
    if (kind === "gps_async" && activeGpsAsync) {
      if (activeGpsAsync.kind === "EXIT_PENDING") return setModal("EXIT");
      setDismissedGps(kind);
      return;
    }
    if (kind === "no_show") {
      setDismissedGps(kind);
      return;
    }
    router.push("/system/health");
  };

  return (
    <ScreenScroll
      edges={SAFE_EDGES.tab}
      refreshControl={refreshControl}
      scrollRef={scrollRef}
      footer={
        awaitingWorkStart ? (
          <PrimaryButton
            label={t("cta.startWorkNow")}
            variant="primary"
            onPress={() => void run({ type: "CONFIRM_WORK_START" })}
            isLoading={busy}
          />
        ) : (
          <PrimaryButton
            label={t(ui.primary.labelKey)}
            variant="primary"
            onPress={() => onHeroAction(ui.primary.action)}
            isLoading={busy}
          />
        )
      }
    >
        <PageHeader title={t("tabs.today")} subtitle={formatDate(nowMs)} helpScreen="today" showHealth />
        <ScreenTips
          screen="today"
          sessionState={sessionState}
          siteCount={sites.length}
          batteryRestricted={healthRaw.batteryOptimization === "restricted"}
          provisionalSeal={false}
          hasSplitRow={false}
          hasZeroOmitted={false}
        />

        {hasConflict ? (
          <ScreenStatusBanner status="conflict" message={t("today.conflictBanner")} onPress={() => router.push("/system/conflict")} />
        ) : null}

        {homeOptionalBanners({
          platform: Platform.OS,
          background: healthRaw.locationBackground,
          battery: healthRaw.batteryOptimization,
          notifications: healthRaw.notifications,
        }).map((id) => (
          <Banner
            key={id}
            tone="warning"
            message={t(
              id === "notifications" ? "onboarding.permNotifHomeBanner" : id === "battery" ? "onboarding.permBatteryHomeBanner" : "onboarding.permBgHomeBanner",
            )}
            onPress={() => void emit({ type: "OPEN_OS_SETTINGS", target: homeBannerSettingsTarget(id) })}
          />
        ))}

        {active?.bookkeeping.integrityReason === "ORPHAN_SESSION" ? (
          <OrphanReviewCard
            startMs={active.actualStartAtMs ?? active.declaredStartAtMs}
            nowMs={nowMs}
            busy={busy}
            fixedLunchMinutes={active.lunch.startAtMs == null ? active.lunch.deductedMinutes : null}
            onContinue={() => void run({ type: "CONTINUE_ORPHAN" })}
            onConfirm={(endAtMs, note) => void run({ type: "CONFIRM_ORPHAN_END", endAtMs, note })}
          />
        ) : null}

        {!crypto.platformSupported ? <ScreenStatusBanner status="degraded" message={t("fieldCrypto.web")} /> : null}

        {ledger.broken ? (
          <ScreenStatusBanner
            status="conflict"
            message={`${t("health.ledger.brokenTitle")} — ${t("health.ledger.brokenBody")}`}
            onPress={() => router.push("/system/health")}
          />
        ) : null}

        <LiveShiftPanel
          ui={ui}
          destination={
            target?.alias ??
            (lastToday && sessionState === "CERRADA" ? sessionSiteLabel(lastToday, state.sites.byId) || null : null)
          }
          onDestinationPress={target ? () => router.push(`/sites/${target.id}`) : undefined}
          uncertified={uncertified}
          nextAction={
            sessionState === "ESPERANDO"
              ? t("today.nextAction", { site: target?.alias ?? t("today.noDestination") })
              : null
          }
          busy={busy}
          pinPrimary
          counter={visitedCount === 1 ? t("today.siteOne") : visitedCount > 1 ? t("today.siteMany", { count: visitedCount }) : null}
          showSummary={!ui.showTimer && (sessionState !== "NO_INICIADA" || summary.netMinutes > 0)}
          onSecondaryAction={ui.secondary ? () => onHeroAction(ui.secondary!.action) : undefined}
        />

        {todayLedger.error || exitDeadline.error ? (
          <ScreenStatusBanner
            status="error"
            message={t("common.loadError")}
            onPress={() => {
              if (todayLedger.error) todayLedger.reload();
              if (exitDeadline.error) exitDeadline.reload();
            }}
          />
        ) : null}
        {uiRequests.autoCloseBanner ? (
          <Banner tone="warning" message={uiRequests.autoCloseBanner} onPress={() => void emit({ type: "AUTO_CLOSE_BANNER_SEEN", dismiss: true })} />
        ) : null}
        {uiRequests.transferSuggestion &&
        active &&
        active.id === uiRequests.transferSuggestion.sessionId &&
        (active.domainStatus === "ACTIVA" || active.domainStatus === "SALIDA") &&
        active.siteId !== uiRequests.transferSuggestion.toSiteId ? (
          <Card testID="transfer-suggestion-card" style={{ borderColor: colors.goldText, borderWidth: TOKENS.layout.hairline }}>
            <Text style={[styles.earlyTitle, { color: colors.text.primary }]}>
              {t("today.transferSuggestTitle", { site: uiRequests.transferSuggestion.toSiteAlias })}
            </Text>
            <Text style={[styles.earlyBody, { color: colors.text.secondary }]}>
              {t("today.transferSuggestBody", { site: uiRequests.transferSuggestion.toSiteAlias })}
            </Text>
            <View style={{ flexDirection: "row", gap: TOKENS.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={t("today.transferSuggestConfirm")}
                  variant="primary"
                  onPress={() =>
                    void run({
                      type: "CONFIRM_SUGGESTED_TRANSFER",
                      sessionId: uiRequests.transferSuggestion!.sessionId,
                      toSiteId: uiRequests.transferSuggestion!.toSiteId,
                    })
                  }
                  isLoading={busy}
                />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={t("today.transferSuggestDismiss")}
                  variant="secondary"
                  onPress={() =>
                    void emit({
                      type: "DISMISS_TRANSFER_SUGGESTION",
                      sessionId: uiRequests.transferSuggestion!.sessionId,
                      toSiteId: uiRequests.transferSuggestion!.toSiteId,
                    })
                  }
                />
              </View>
            </View>
          </Card>
        ) : null}
        {!active ? (
          <GroupedCard>
            <DetailRow
              icon="shield-checkmark-outline"
              iconTone="primary"
              title={t("today.trustShort")}
              subtitle={t("today.howItWorks")}
              chevron
              onPress={() => setModal("TRUST")}
            />
          </GroupedCard>
        ) : null}
        {awaitingWorkStart && active?.bookkeeping.arrivedAtMs != null ? (
          <Card testID="early-arrival-card" style={{ borderColor: colors.goldText, borderWidth: TOKENS.layout.hairline }}>
            <Text style={[styles.earlyTitle, { color: colors.text.primary }]}>
              {t("today.earlyArrivalTitle", { time: formatTime(active.bookkeeping.arrivedAtMs) })}
            </Text>
            <Text style={[styles.earlyBody, { color: colors.text.secondary }]}>{t("today.earlyArrivalBody")}</Text>
            <PrimaryButton
              label={t("cta.startWorkNow")}
              variant="primary"
              onPress={() => void run({ type: "CONFIRM_WORK_START" })}
              isLoading={busy}
            />
          </Card>
        ) : null}
        {active?.bookkeeping.compliance?.manualArrival ? <Banner tone="info" message={t("today.manualArrival")} /> : null}
        {targetNeedsCoordsWarning ? (
          <Banner tone="warning" message={t("sites.coordsMissing")} onPress={() => (target ? router.push(`/sites/${target.id}`) : router.push("/sites"))} />
        ) : null}

        {noSitesNoSession ? (
          <EmptyState
            compact
            title={t("today.emptyHint")}
            icon="location-outline"
            action={{ label: t("cta.createFirstSite"), onPress: () => router.push("/sites/new") }}
          />
        ) : null}

        {gpsKind && gpsKind !== dismissedGps ? (
          <GpsExceptionCard
            kind={gpsKind}
            gpsAsync={activeGpsAsync}
            busy={busy}
            onPrimary={() => onGpsPrimary(gpsKind)}
            onSecondary={() => onGpsSecondary(gpsKind)}
          />
        ) : null}

        {active ? (
          <SessionTimeline
            events={ledgerToTimeline(filterHumanMilestones(todayLedger.data ?? []), (e) => tLedgerIntent(e.intent))}
            loading={todayLedger.loading}
            compact
            showBrandMark
            onViewDetails={() => router.push(`/session/${active.id}`)}
            viewDetailsLabel={t("today.viewSession")}
          />
        ) : null}

        {visited.length > 1 ? (
          <Card style={styles.visited}>
            <Text style={[styles.sectionLabel, { color: colors.text.secondary }]}>{t("today.visitedToday")}</Text>
            <View style={styles.chips}>
              {visited.map((s) => (
                <Chip key={s!.id} label={s!.alias} />
              ))}
            </View>
          </Card>
        ) : null}

        {(sessionState === "TRASLADO" && active) ||
        (canErrand && active) ||
        canExtend ||
        (sessionState === "CERRADA" && lastToday) ||
        (active && sessionState !== "NO_INICIADA" && sessionState !== "CERRADA") ||
        !noSitesNoSession ? (
          <GroupedCard>
            {sessionState === "TRASLADO" && active ? (
              <DetailRow
                testID="today-cancel-transfer"
                icon="close-circle-outline"
                destructive
                title={t("cta.cancelTransfer")}
                chevron
                onPress={() => {
                  setCancelNote("");
                  setModal("CANCEL_TRANSFER");
                }}
              />
            ) : null}
            {canErrand && active ? (
              <DetailRow
                icon="car-outline"
                iconTone="info"
                title={t("today.errand")}
                chevron
                onPress={() => {
                  if (active.siteId == null) return;
                  void run({ type: "START_TRANSFER", toSiteId: active.siteId, purpose: "ERRAND" });
                }}
              />
            ) : null}
            {canExtend ? (
              <DetailRow
                icon="time-outline"
                iconTone="warning"
                title={t("today.keepWorking")}
                chevron
                onPress={() => setModal("EXTEND")}
              />
            ) : null}
            {sessionState === "CERRADA" && lastToday ? (
              <>
                <DetailRow
                  icon="checkmark-done-outline"
                  iconTone="success"
                  title={t("today.ackDay")}
                  chevron
                  onPress={() => void run({ type: "ACK_DAY_SUMMARY", sessionId: lastToday.id })}
                />
                <DetailRow
                  icon="create-outline"
                  iconTone="primary"
                  title={t("today.correctDay")}
                  chevron
                  onPress={() => router.push(`/session/${lastToday.id}`)}
                />
              </>
            ) : null}
            {active && sessionState !== "NO_INICIADA" && sessionState !== "CERRADA" ? (
              <DetailRow
                icon="document-text-outline"
                iconTone="neutral"
                title={t("today.quickNote")}
                chevron
                onPress={() => setModal("NOTE")}
              />
            ) : null}
            {!noSitesNoSession ? (
              <DetailRow
                icon="location-outline"
                iconTone="primary"
                title={t("cta.manageSites")}
                chevron
                onPress={() => router.push("/sites")}
              />
            ) : null}
          </GroupedCard>
        ) : null}

      <TodayModals
        modal={modal}
        setModal={setModal}
        state={state}
        nowMs={nowMs}
        active={active}
        target={target}
        sites={sites}
        company={company}
        summary={summary}
        dayLunch={dayLunch}
        lunchPrompt={lunchPrompt}
        lunchUsedToday={lunchUsedToday}
        exitDeadline={exitDeadline}
        exitReopened={exitReopened}
        busy={busy}
        cancelNote={cancelNote}
        setCancelNote={setCancelNote}
        run={run}
        onQuickCreate={onQuickCreate}
        showToast={showToast}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  visited: { gap: TOKENS.spacing.sm },
  sectionLabel: { ...FONT.label },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: TOKENS.spacing.sm },
  earlyTitle: { ...FONT.cardTitle, marginBottom: TOKENS.spacing.xs },
  earlyBody: { ...FONT.bodySmall, marginBottom: TOKENS.spacing.md },
});

const CLOSING_ACTIONS: readonly HeroAction[] = ["OPEN_LUNCH_CLOSE", "OPEN_LUNCH_FINISH", "OPEN_EXIT_MODAL"];

/** H-6: en jornada huérfana, ni el pie ni el hero ofrecen un cierre que la máquina rechaza. */
function orphanUi(ui: ReturnType<typeof getSessionStateUI>, orphan: boolean): ReturnType<typeof getSessionStateUI> {
  if (!orphan) return ui;
  return {
    ...ui,
    primary: CLOSING_ACTIONS.includes(ui.primary.action) ? { labelKey: "today.orphanReviewCta", action: "REVIEW_ORPHAN" } : ui.primary,
    secondary: ui.secondary && CLOSING_ACTIONS.includes(ui.secondary.action) ? null : ui.secondary,
  };
}
