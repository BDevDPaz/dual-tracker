/**
 * sites/[id].tsx — Ficha de sitio (Producto §5.11). NUEVO.
 * Datos del destino, editar radio, visitas a ese siteId y archivar.
 * Archivar no borra historial. Intenciones: UPSERT_SITE, ARCHIVE_SITE.
 */
import { useState } from "react";
import { Text, StyleSheet } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ConfirmActionModal } from "../../src/components/modals";
import { SiteRadiusField } from "../../src/components/sites/SiteRadiusField";
import { Button, Card, DetailRow, GroupedCard, NotFoundState, SAFE_EDGES, ScreenContainer, ScreenScroll, Section } from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { HelpButton } from "../../src/components/support/HelpButton";
import { ScreenStatusBanner, SessionListItem } from "../../src/components/blocks";
import { FONT, TOKENS } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useAutoRefresh, useBusyAction, useClock, usePullToRefresh, useWorkTracker } from "../../src/core/hooks";
import { selectComputedSessions, selectIsAdminUnlocked, selectIsHydrated, selectIsSiteInOpenSession, selectSiteById, selectSiteLastVisitAtMs, selectVisibleSessions, sessionVisitsSite } from "../../src/core/selectors";
import { t , useLanguage } from "../../src/i18n";
import { formatDate } from "../../src/utils/dateUtils";
import { readTwoPositionsDetailed, type LocateFailureReason } from "../../src/utils/locateReadings";
import { parseSiteRadius } from "../../src/utils/siteRadius";

export default function SiteDetailScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const siteId = Number(id);
  const { state, emit } = useWorkTracker();
  const nowMs = useClock(60_000);
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();
  const site = Number.isFinite(siteId) ? selectSiteById(state, siteId) : null;
  const unlocked = selectIsAdminUnlocked(state, nowMs);
  const [radius, setRadius] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmMove, setConfirmMove] = useState(false);
  const [locateError, setLocateError] = useState<LocateFailureReason | "spread" | null>(null);
  const [visibleVisits, setVisibleVisits] = useState(20);
  const [placeNameMissing, setPlaceNameMissing] = useState(false);
  const { busy, run } = useBusyAction();
  const storedRadius = site?.radiusM ?? state.settings.company.defaultRadiusM;
  const radiusValue = radius ?? String(storedRadius);
  const radiusM = parseSiteRadius(radiusValue);
  const radiusDirty = site != null && radius !== null && radiusM !== storedRadius;

  const saveRadius = () => {
    if (!site || radiusM === null) return;
    const savedRadius = radiusM;
    return run(async () => {
      const res = await emit({
        type: "UPSERT_SITE",
        site: {
          id: site.id,
          alias: site.alias,
          address: site.address,
          clientName: site.clientName,
          notes: site.notes,
          radiusM: savedRadius,
        },
      });
      if (res.ok) setRadius(null);
      return res;
    });
  };
  const chain = useFormFocusChain(FORM_FIELDS.siteRadius, {
    canSubmit: radiusDirty && radiusM !== null && !busy,
    onSubmit: () => void saveRadius(),
  });

  if (!selectIsHydrated(state)) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }
  if (!site) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <NotFoundState title={t("sites.notFound")} onBack={() => (router.canGoBack() ? router.back() : router.replace("/sites"))} />
      </ScreenContainer>
    );
  }

  const visits = selectComputedSessions(
    state,
    nowMs,
    selectVisibleSessions(state).filter((s) => sessionVisitsSite(s, site.id)),
  );
  const lastVisit = selectSiteLastVisitAtMs(state, site.id);

  const hasPoint = site.targetLat !== null && site.targetLon !== null;
  // Fijar el primer punto no pide PIN; mover uno guardado, sí (el router lo exige).
  const moveLocked = hasPoint && !unlocked;
  const archiveLocked = selectIsSiteInOpenSession(state, site.id);
  const locate = () =>
    run(async () => {
      setLocateError(null);
      setPlaceNameMissing(false);
      const pos = await readTwoPositionsDetailed();
      if (!pos.ok) {
        setLocateError(pos.reason);
        return { ok: false as const, code: "INVALID_POINT" };
      }
      const res = await emit({ type: "LOCATE_SITE", siteId: site.id, readings: pos.readings });
      if (res.ok) {
        setConfirmMove(false);
        const data = res.data;
        const placeName = data && typeof data === "object" && "placeName" in data ? (data as { placeName: unknown }).placeName : null;
        setPlaceNameMissing(typeof placeName !== "string" || placeName.trim().length === 0);
      } else {
        setLocateError(res.code === "READINGS_TOO_FAR" ? "spread" : "unavailable");
      }
      return res;
    });

  const archive = () =>
    run(async () => {
      const res = await emit({ type: "ARCHIVE_SITE", siteId: site.id });
      if (res.ok) router.back();
      else setConfirmArchive(false);
      return res;
    });

  return (
    <ScreenScroll edges={SAFE_EDGES.stack} refreshControl={refreshControl}>
      <Stack.Screen options={{ title: site.alias || t("sites.title"), headerRight: () => <HelpButton screen="siteEdit" /> }} />
        {!site.active ? <ScreenStatusBanner status="degraded" message={t("sites.archived")} /> : null}
        {site.unreadableFields?.length ? <ScreenStatusBanner status="degraded" message={t("fieldCrypto.unreadableSite")} /> : null}
        <GroupedCard
          footer={
            (site.active && moveLocked) || locateError || placeNameMissing ? (
              <>
                {site.active && moveLocked ? (
                  <Text style={[styles.hint, { color: colors.text.secondary }]} testID="site-move-locked">
                    {t("sites.moveLocked")}
                  </Text>
                ) : null}
                {locateError ? (
                  <Text style={[styles.hint, { color: colors.statusText.warning }]}>
                    {t(
                      locateError === "timeout"
                        ? "sites.locateTimeout"
                        : locateError === "permission"
                          ? "sites.locatePermission"
                          : locateError === "spread"
                            ? "sites.locateSpread"
                            : "sites.locateFailed",
                    )}
                  </Text>
                ) : null}
                {placeNameMissing ? <Text style={[styles.hint, { color: colors.statusText.warning }]}>{t("sites.placeNameUnavailable")}</Text> : null}
              </>
            ) : undefined
          }
        >
          <DetailRow icon="location-outline" iconTone="neutral" title={t("sites.address")} value={site.address || t("common.notSet")} />
          <DetailRow icon="business-outline" iconTone="neutral" title={t("sites.clientLabel")} value={site.clientName ?? t("common.notSet")} />
          <DetailRow icon="document-text-outline" iconTone="neutral" title={t("sites.notesLabel")} value={site.notes ?? t("common.notSet")} />
          <DetailRow
            icon="locate-outline"
            iconTone={hasPoint ? "success" : "warning"}
            title={t("sites.coords")}
            value={hasPoint ? `${site.targetLat!.toFixed(5)}, ${site.targetLon!.toFixed(5)}` : t("sites.coordsMissing")}
            valueTone={hasPoint ? "default" : "warning"}
            mono
          />
          <DetailRow icon="calendar-outline" iconTone="neutral" title={t("sites.lastVisit")} value={lastVisit ? formatDate(lastVisit) : t("sites.never")} />
          {site.active ? (
            <DetailRow
              icon="navigate-outline"
              iconTone="primary"
              title={hasPoint ? t("sites.locateConfirm") : t("sites.locateHere")}
              disabled={busy || moveLocked}
              locked={moveLocked}
              chevron
              onPress={() => (hasPoint ? setConfirmMove(true) : void locate())}
            />
          ) : null}
        </GroupedCard>

        {site.active ? (
          unlocked ? (
            <Card style={styles.card}>
              <SiteRadiusField {...chain.props("radius")} value={radiusValue} onChangeText={setRadius} />
              {radiusDirty ? (
                <Button label={t("common.save")} size="sm" disabled={radiusM === null || busy} isLoading={busy} onPress={() => void saveRadius()} />
              ) : null}
            </Card>
          ) : (
            <GroupedCard footer={<Text style={[styles.hint, { color: colors.text.secondary }]}>{t("notifications.thresholdsLocked")}</Text>}>
              <DetailRow icon="radio-button-on-outline" iconTone="neutral" title={t("sites.radius")} value={`${storedRadius} m`} locked />
            </GroupedCard>
          )
        ) : null}

        <Section title={`${t("sites.visits")} (${visits.length})`}>
          {visits.length === 0 ? <Text style={{ color: colors.text.muted }}>{t("common.noData")}</Text> : null}
          {visits.slice(0, visibleVisits).map((c) => (
            <SessionListItem key={c.session.id} item={c} onPress={() => router.push(`/session/${c.session.id}`)} />
          ))}
          {visits.length > visibleVisits ? (
            <Button
              label={t("sites.showMoreVisits", { count: visits.length - visibleVisits })}
              variant="ghost"
              size="sm"
              onPress={() => setVisibleVisits((n) => n + 20)}
            />
          ) : null}
        </Section>

        {site.active ? (
          <Button label={t("sites.archive")} variant="danger" disabled={busy || archiveLocked} onPress={() => setConfirmArchive(true)} />
        ) : null}
        {site.active && archiveLocked ? (
          <Text style={{ color: colors.text.secondary }} testID="site-archive-locked">
            {t("sites.archiveLocked")}
          </Text>
        ) : null}
        <ConfirmActionModal
          visible={confirmMove}
          title={t("sites.moveTitle")}
          description={t("sites.moveBody")}
          confirmLabel={t("sites.locateConfirm")}
          requireSwipe
          busy={busy}
          onCancel={() => setConfirmMove(false)}
          onConfirm={() => void locate()}
        />
        <ConfirmActionModal
          visible={confirmArchive}
          title={t("sites.archiveTitle")}
          description={t("sites.archiveBody")}
          confirmLabel={t("sites.archive")}
          requireSwipe
          busy={busy}
          onCancel={() => setConfirmArchive(false)}
          onConfirm={() => void archive()}
        />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  card: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.xs },
  hint: { ...FONT.caption },
});
