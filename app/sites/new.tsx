/**
 * sites/new.tsx — Alta de sitio (Producto §5.11). NUEVO.
 * Dirección (obligatoria), cliente, notas y radio (default de Settings).
 * UPSERT_SITE geocodifica y guarda targetLat/targetLon (SiteRegistry); la
 * preview de coordenadas se muestra al resolver. No activa geocerca ni
 * inicia jornada.
 */
import { useState } from "react";
import { Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SiteRadiusField } from "../../src/components/sites/SiteRadiusField";
import { Button, Card, DetailRow, GroupedCard, Input, SAFE_EDGES, ScreenScroll } from "../../src/components/ui";
import { useFormFocusChain } from "../../src/components/ui/formChain";
import { FORM_FIELDS } from "../../src/components/ui/formFields";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import type { Site } from "../../src/core/contracts";
import { useBusyAction, useClock, useWorkTracker } from "../../src/core/hooks";
import { selectIsAdminUnlocked } from "../../src/core/selectors";
import { t , useLanguage } from "../../src/i18n";
import { parseSiteRadius } from "../../src/utils/siteRadius";

export default function NewSiteScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, emit } = useWorkTracker();
  const [alias, setAlias] = useState("");
  const [address, setAddress] = useState("");
  const [client, setClient] = useState("");
  const [notes, setNotes] = useState("");
  const [radius, setRadius] = useState(String(state.settings.company.defaultRadiusM));
  const { busy, run } = useBusyAction();
  const [saved, setSaved] = useState<Site | null>(null);

  const nowMs = useClock(15_000);
  const radiusM = parseSiteRadius(radius);
  // Un radio propio (distinto al de la empresa) es de zona admin, como al editarlo.
  const radiusLocked = radiusM !== null && radiusM !== state.settings.company.defaultRadiusM && !selectIsAdminUnlocked(state, nowMs);
  const valid = address.trim().length > 0 && radiusM !== null && !radiusLocked;
  const canSaveUnlocated = alias.trim().length > 0 && radiusM !== null && !radiusLocked;
  const onSave = () => {
    if (radiusM === null || saved) return;
    const savedRadius = radiusM;
    return run(async () => {
      const res = await emit({
        type: "UPSERT_SITE",
        site: {
          alias: alias.trim() || address.trim(),
          address: address.trim(),
          clientName: client.trim() || null,
          notes: notes.trim() || null,
          radiusM: savedRadius,
        },
      });
      if (res.ok && res.data) setSaved(res.data as Site);
      return res;
    });
  };
  const onSaveUnlocated = () => {
    if (radiusM === null || saved || !alias.trim()) return;
    const savedRadius = radiusM;
    return run(async () => {
      const res = await emit({
        type: "UPSERT_SITE",
        site: {
          alias: alias.trim(),
          address: "",
          unlocated: true,
          clientName: client.trim() || null,
          notes: notes.trim() || null,
          radiusM: savedRadius,
        },
      });
      if (res.ok && res.data) setSaved(res.data as Site);
      return res;
    });
  };
  const chain = useFormFocusChain(FORM_FIELDS.siteNew, { onSubmit: () => void onSave(), canSubmit: valid && !busy && !saved });

  return (
    <ScreenScroll edges={SAFE_EDGES.stack}>
      <Card style={styles.formCard}>
        <Input {...chain.props("alias")} label={t("sites.alias")} value={alias} onChangeText={setAlias} editable={!saved} />
        <Input {...chain.props("address")} label={`${t("sites.address")} *`} value={address} onChangeText={setAddress} editable={!saved} />
        <Input {...chain.props("client")} label={t("sites.client")} value={client} onChangeText={setClient} editable={!saved} />
        <Input {...chain.props("notes")} label={t("sites.notes")} value={notes} onChangeText={setNotes} multiline editable={!saved} />
        <SiteRadiusField {...chain.props("radius")} value={radius} onChangeText={setRadius} editable={!saved} />
        {radiusLocked ? (
          <Text style={[styles.hint, { color: colors.statusText.warning }]} testID="site-radius-locked">
            {t("sites.radiusLocked")}
          </Text>
        ) : null}
      </Card>

      <GroupedCard title={t("sites.coords")} style={styles.coordsCard}>
        {saved ? (
          saved.targetLat !== null && saved.targetLon !== null ? (
            <DetailRow
              icon="locate-outline"
              iconTone="success"
              title={t("sites.latLon")}
              value={`${saved.targetLat.toFixed(5)}, ${saved.targetLon.toFixed(5)}`}
              valueTone="success"
              mono
            />
          ) : (
            <DetailRow icon="warning-outline" iconTone="warning" title={t("sites.coordsMissing")} />
          )
        ) : (
          <DetailRow icon="locate-outline" iconTone="neutral" title={t("sites.coordsPending")} />
        )}
      </GroupedCard>

      {saved ? (
        <Button label={t("common.continue")} onPress={() => router.replace(`/sites/${saved.id}`)} />
      ) : (
        <>
          <Button label={t("sites.saveSite")} disabled={!valid || busy} isLoading={busy} onPress={() => void onSave()} />
          <Button label={t("sites.saveUnlocated")} variant="secondary" disabled={!canSaveUnlocated || busy} onPress={() => void onSaveUnlocated()} />
        </>
      )}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  formCard: { padding: TOKENS.spacing.lg, gap: TOKENS.spacing.sm, marginBottom: TOKENS.spacing.md },
  coordsCard: { marginBottom: TOKENS.spacing.md },
  hint: { ...FONT.caption },
});
