/**
 * (tabs)/history.tsx — Historial de sesiones (Producto §5.8). REDISEÑO.
 * Lista auditable (no simulador de corrupción). Rango semanal con flechas,
 * rollup semanal, filtros reales por periodo e integridad y tap →
 * /session/[id]. Sin mutaciones directas; sin swipe-to-delete.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, View, Text, StyleSheet, FlatList, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Card, DetailRow, GroupedCard, PageHeader, SAFE_EDGES, ScreenContainer, SegmentedControl, SummaryCard, VmacSheet } from "../../src/components/ui";
import { AlertCenter } from "../../src/components/ui/AlertCenter";
import { ScreenTips } from "../../src/components/support/ScreenTips";
import { ScreenStatusBanner, SessionListItem } from "../../src/components/blocks";
import { TOKENS, FONT, ICON } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useAutoRefresh, useClock, usePullToRefresh, useWorkTracker } from "../../src/core/hooks";
import { resolveWeekCursor } from "../../src/core/refresh/weekCursor";
import {
  formatCents,
  formatHundredths,
  minutesToHundredths,
  selectCalendarHistory,
  selectComputedSessions,
  selectHasConflict,
  selectHistoryAllRows,
  selectBootError,
  selectIsHydrated,
  selectPeriodSessionRows,
  selectReviewSessions,
  type ComputedSession,
  type PeriodSessionRow,
} from "../../src/core/selectors";
import { t, useLanguage } from "../../src/i18n";
import { formatRange, formatUiDecimal, getWeekEnd, getWeekStart, shiftWeek, weekPeriodId } from "../../src/utils/dateUtils";

type Filter = "ALL" | "WEEK" | "MANUAL" | "AUTO" | "CONFLICT";
const FILTERS: Filter[] = ["ALL", "WEEK", "MANUAL", "AUTO", "CONFLICT"];

export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const lang = useLanguage();
  const [vmac, setVmac] = useState(false);
  const { state } = useWorkTracker();
  const nowMs = useClock(60_000);
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();
  const calendar = selectCalendarHistory(state);
  const [weekStart, setWeekStart] = useState(() => getWeekStart(nowMs, calendar));
  const [weekPinned, setWeekPinned] = useState(false);
  const [filter, setFilter] = useState<Filter>("WEEK");
  useEffect(() => {
    const next = resolveWeekCursor({ weekStart, nowMs, pinned: weekPinned, history: calendar });
    if (next !== weekStart) setWeekStart(next);
  }, [weekStart, nowMs, weekPinned, calendar]);
  const weekEnd = getWeekEnd(weekStart, calendar);
  const isCurrentWeek = weekStart >= getWeekStart(nowMs, calendar);

  const weekRows = useMemo(
    () => selectPeriodSessionRows(state, weekStart, weekEnd, nowMs),
    [state, nowMs, weekStart, weekEnd],
  );
  const computedById = useMemo(() => {
    const map = new Map(selectComputedSessions(state, nowMs).map((c) => [c.session.id, c]));
    return map;
  }, [state, nowMs]);
  const weekHours = formatHundredths(minutesToHundredths(weekRows.reduce((a, r) => a + (r.netMinutes ?? 0), 0)));
  const weekGrossCents = weekRows.reduce((a, r) => a + (r.grossCents ?? 0), 0);
  const counts = { VALID: 0, MANUAL: 0, AUTO: 0, CONFLICT: 0 };
  weekRows.forEach((r) => {
    counts[r.session.integrityClass] += 1;
  });

  // Interpretación: "Todo" = historial completo; el resto se acota a la semana seleccionada.
  type HistoryRow = { key: string; item: ComputedSession; slice?: PeriodSessionRow; hoursText?: string };
  const items = useMemo((): HistoryRow[] => {
    const hoursUnit = t("common.hours", {}, lang);
    const hoursFor = (minutes: number) => `${formatHundredths(minutesToHundredths(minutes))} ${hoursUnit}`;
    const hoursById = new Map(weekRows.map((r) => [r.session.id, hoursFor(r.netMinutes ?? 0)]));
    if (filter === "ALL") {
      // HH-4: la misma fila de periodo que «Esta semana» (statement del periodo), no previewSession.
      return selectHistoryAllRows(state, nowMs).flatMap((slice) => {
        const item = computedById.get(slice.session.id);
        if (!item) return [];
        return [{ key: String(slice.session.id), item, slice, hoursText: slice.netMinutes == null ? undefined : hoursFor(slice.netMinutes) }];
      });
    }
    const pool = filter === "WEEK" ? weekRows : weekRows.filter((c) => c.session.integrityClass === filter);
    return pool.flatMap((slice) => {
      const item = computedById.get(slice.session.id);
      if (!item) return [];
      return [{ key: String(slice.session.id), item, slice, hoursText: hoursById.get(slice.session.id) }];
    });
  }, [filter, state, nowMs, weekRows, computedById, lang]);

  const handlePress = useCallback((id: number) => router.push(`/session/${id}`), [router]);
  const renderItem = useCallback(
    ({ item }: { item: HistoryRow }) => (
      <SessionListItem item={item.item} slice={item.slice} hoursText={item.hoursText} onPress={() => handlePress(item.item.session.id)} />
    ),
    [handlePress],
  );

  // P1: 2 banners conflict en un solo AlertCenter.
  const orphan = selectReviewSessions(state).find((s) => s.bookkeeping.integrityReason === "ORPHAN_SESSION");
  const historyAlerts: React.ComponentProps<typeof AlertCenter>["alerts"] = [];
  if (selectHasConflict(state)) {
    historyAlerts.push({ key: "conflict", message: t("screen.conflict"), tone: "danger", onPress: () => router.push("/system/conflict") });
  }
  if (orphan) {
    historyAlerts.push({ key: "orphan", message: t("today.orphanTitle"), tone: "danger", onPress: () => router.push(`/session/${orphan.id}`) });
  }

  // HH-2: antes de hidratar no se dice «vacío» (igual que el detalle).
  if (!selectIsHydrated(state)) {
    return (
      <ScreenContainer edges={SAFE_EDGES.tab}>
        <PageHeader title={t("history.title")} helpScreen="history" showHealth />
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }

  const bootError = selectBootError(state);
  const listHeader = (
    <>
      <PageHeader title={t("history.title")} helpScreen="history" showHealth />
      {bootError ? <ScreenStatusBanner status="error" message={t("common.loadError")} /> : null}
      <ScreenTips
        screen="history"
        sessionState={null}
        siteCount={0}
        batteryRestricted={false}
        provisionalSeal={false}
        hasSplitRow={weekRows.some((r) => r.continuesFromMs != null || r.continuesUntilMs != null)}
        hasZeroOmitted={weekRows.some((r) => r.zeroDuration)}
      />
      <Card style={styles.weekCard}>
        <View style={styles.weekRow}>
          <Pressable
            onPress={() => {
              setWeekPinned(true);
              setWeekStart((w) => shiftWeek(w, -1, calendar));
            }}
            accessibilityRole="button"
            accessibilityLabel={t("a11y.prevWeek")}
            style={styles.weekHit}
          >
            <Ionicons name="chevron-back" size={ICON.lg} color={colors.text.primary} />
          </Pressable>
          <Text style={[styles.weekText, { color: colors.text.primary }]}>{formatRange(weekStart, weekEnd)}</Text>
          <Pressable
            disabled={isCurrentWeek}
            onPress={() => {
              const next = shiftWeek(weekStart, 1, calendar);
              const current = getWeekStart(nowMs, calendar);
              if (next >= current) {
                setWeekPinned(false);
                setWeekStart(current);
              } else {
                setWeekPinned(true);
                setWeekStart(next);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={t("a11y.nextWeek")}
            accessibilityState={{ disabled: isCurrentWeek }}
            style={styles.weekHit}
          >
            <Ionicons name="chevron-forward" size={ICON.lg} color={isCurrentWeek ? colors.text.muted : colors.text.primary} />
          </Pressable>
        </View>
      </Card>

      {historyAlerts.length > 0 ? <AlertCenter alerts={historyAlerts} /> : null}

      <SummaryCard
        hoursLabel={t("today.netHours")}
        hours={`${formatUiDecimal(weekHours)} ${t("common.hours")}`}
        moneyLabel={t("today.estimate")}
        money={formatCents(weekGrossCents)}
      />
      <GroupedCard title={t("history.weeklyRollup")} style={styles.rollup}>
        <DetailRow
          icon="create-outline"
          iconTone={counts.MANUAL > 0 ? "warning" : "neutral"}
          title={t("history.manualCount")}
          value={String(counts.MANUAL)}
          valueTone={counts.MANUAL > 0 ? "warning" : "default"}
        />
        <DetailRow
          icon="alert-circle-outline"
          iconTone={counts.CONFLICT > 0 ? "danger" : "neutral"}
          title={t("history.conflictCount")}
          value={String(counts.CONFLICT)}
          valueTone={counts.CONFLICT > 0 ? "danger" : "default"}
        />
        {/* HH-1: la semana elegida se lleva al reporte del periodo. */}
        <DetailRow
          testID="history-period-report"
          icon="document-text-outline"
          iconTone="primary"
          title={t(isCurrentWeek ? "history.periodReport" : "history.selectedPeriodReport")}
          chevron
          onPress={() => router.push(`/report/${weekPeriodId(weekStart, calendar)}`)}
        />
      </GroupedCard>

      <View style={styles.filterBlock}>
        <Pressable onPress={() => setVmac(true)} accessibilityRole="button" accessibilityLabel={t("vmac.open")} style={styles.vmac}>
          <Ionicons name="information-circle-outline" size={ICON.sm} color={colors.goldText} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={[styles.vmacText, { color: colors.goldText }]}>{t("vmac.mark")}</Text>
        </Pressable>
        <SegmentedControl
          scrollable
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({ value: f, label: t(`history.filters.${f}`) }))}
        />
        {filter === "ALL" ? <Text style={[styles.hint, { color: colors.text.secondary }]}>{t("history.allHint")}</Text> : null}
      </View>
    </>
  );

  return (
    <ScreenContainer edges={SAFE_EDGES.tab}>
      <FlatList
        style={styles.listFlex}
        data={items}
        keyExtractor={(c) => c.key}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "ios"}
        updateCellsBatchingPeriod={50}
        ListEmptyComponent={<ScreenStatusBanner status="empty" message={t(filter === "WEEK" || filter === "ALL" ? "history.empty" : "history.emptyFilter")} emptyDescription={t(filter === "WEEK" || filter === "ALL" ? "history.emptyBody" : "history.emptyFilterBody")} emptyIcon="calendar-outline" />}
        contentContainerStyle={styles.list}
        refreshControl={refreshControl}
      />
      <VmacSheet visible={vmac} onClose={() => setVmac(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  weekCard: { paddingVertical: TOKENS.spacing.xs, paddingHorizontal: TOKENS.spacing.sm, marginBottom: TOKENS.spacing.md },
  weekHit: { minWidth: TOKENS.layout.minTouchTarget, minHeight: TOKENS.layout.minTouchTarget, alignItems: "center", justifyContent: "center" },
  weekRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  weekText: { ...FONT.bodyStrong, flex: 1, textAlign: "center" },
  rollup: { marginBottom: TOKENS.spacing.md },
  filterBlock: { gap: TOKENS.spacing.xs, marginBottom: TOKENS.spacing.md },
  hint: { ...FONT.caption },
  vmac: { minHeight: TOKENS.layout.minTouchTarget, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: TOKENS.spacing.xs },
  vmacText: { ...FONT.label },
  listFlex: { flex: 1 },
  list: { paddingBottom: TOKENS.spacing["3xl"], flexGrow: 1 },
});
