/**
 * sites/index.tsx — Catálogo de sitios (Producto §5.11). NUEVO.
 * Búsqueda, lista de sitios activos (alias, cliente, radio, última visita) y
 * CTA Nuevo destino. Lee SiteRegistry vía selectores.
 */
import { useMemo, useState } from "react";
import { Platform, View, Text, StyleSheet, FlatList, Pressable, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, EmptyState, Input, SAFE_EDGES, ScreenContainer } from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { ScreenStatusBanner } from "../../src/components/blocks";
import { TOKENS, FONT, ICON } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useAutoRefresh, usePullToRefresh, useWorkTracker } from "../../src/core/hooks";
import { selectIsHydrated, selectSiteLastVisitAtMs, selectSites } from "../../src/core/selectors";
import { t , useLanguage } from "../../src/i18n";
import { formatDate } from "../../src/utils/dateUtils";

export default function SitesIndexScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkTracker();
  const { refreshControl } = usePullToRefresh();
  useAutoRefresh();
  const [q, setQ] = useState("");
  const searchChain = useFormFocusChain(FORM_FIELDS.siteSearch, { onSubmit: () => undefined, canSubmit: false });
  const sites = selectSites(state);
  const radiusDefault = state.settings.company.defaultRadiusM;
  const osLimit = Platform.OS === "ios" ? 20 : 100;
  const activeGeoSites = sites.filter((s) => s.targetLat !== null && s.targetLon !== null).length;
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return sites;
    return sites.filter((x) => [x.alias, x.address, x.clientName ?? ""].some((v) => v.toLowerCase().includes(s)));
  }, [q, sites]);

  if (!selectIsHydrated(state)) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScreenStatusBanner status="loading" message={t("common.loading")} />
      </ScreenContainer>
    );
  }

  if (sites.length === 0) {
    return (
      <ScreenContainer edges={SAFE_EDGES.stack}>
        <ScrollView contentContainerStyle={styles.empty} refreshControl={refreshControl}>
          <EmptyState
            title={t("sites.empty")}
            description={t("sites.emptyBody")}
            icon="location-outline"
            action={{ label: t("cta.createFirstSite"), onPress: () => router.push("/sites/new") }}
          />
        </ScrollView>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={SAFE_EDGES.stack}>
      <Input {...searchChain.props("search")} placeholder={t("sites.search")} value={q} onChangeText={setQ} icon="search-outline" clearable />
      {activeGeoSites >= osLimit - 5 ? (
        <ScreenStatusBanner status="degraded" message={t("sites.osLimitHint", { active: activeGeoSites, limit: osLimit })} />
      ) : null}
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        refreshControl={refreshControl}
        contentContainerStyle={styles.listContent}
        initialNumToRender={15}
        maxToRenderPerBatch={15}
        windowSize={5}
        removeClippedSubviews
        updateCellsBatchingPeriod={50}
        ListEmptyComponent={<ScreenStatusBanner status="empty" message={t("sites.noResults", { query: q.trim() })} emptyIcon="location-outline" />}
        renderItem={({ item }) => {
          const lastVisit = selectSiteLastVisitAtMs(state, item.id);
          const alias = item.unreadableFields?.includes("alias") && !item.alias ? t("fieldCrypto.unreadableSite") : item.alias;
          const visit = lastVisit ? formatDate(lastVisit) : t("sites.never");
          const meta = `${item.clientName ? `${item.clientName} · ` : ""}${item.radiusM ?? radiusDefault} m`;
          return (
          <Pressable
            onPress={() => router.push(`/sites/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${alias}. ${meta}. ${t("sites.lastVisit")}: ${visit}`}
            accessibilityHint={t("a11y.linkHint")}
            style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: item.targetLat === null ? colors.statusBg.warning : colors.statusBg.primary }]}>
              <Ionicons
                name={item.targetLat === null ? "warning-outline" : "location-outline"}
                size={ICON.md}
                color={item.targetLat === null ? colors.statusText.warning : colors.goldText}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.alias, { color: colors.text.primary }]}>{alias}</Text>
              <Text style={[styles.meta, { color: colors.text.secondary }]}>{meta}</Text>
              <Text style={[styles.meta, { color: colors.text.muted }]}>
                {t("sites.lastVisit")}: {visit}
              </Text>
              {item.targetLat === null ? <Text style={[styles.meta, { color: colors.statusText.warning }]}>{t("sites.coordsMissing")}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={ICON.md} color={colors.text.muted} accessibilityElementsHidden importantForAccessibility="no" />
          </Pressable>
          );
        }}
      />
      <Button label={t("sites.newSite")} iconName="add" style={styles.newButton} onPress={() => router.push("/sites/new")} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1 },
  list: { flex: 1 },
  listContent: { flexGrow: 1, gap: TOKENS.spacing.xs, paddingTop: TOKENS.spacing.xs },
  rowCard: { flexDirection: "row", alignItems: "center", minHeight: TOKENS.layout.minTouchTarget, padding: TOKENS.spacing.md, borderRadius: TOKENS.radius.lg, borderWidth: TOKENS.layout.hairline, gap: TOKENS.spacing.md },
  iconWrap: { width: 34, height: 34, borderRadius: TOKENS.radius.sm + 2, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  alias: { ...FONT.bodyStrong },
  meta: { ...FONT.caption, marginTop: TOKENS.spacing.xxs },
  newButton: { marginTop: TOKENS.spacing.sm },
});
