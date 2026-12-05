/**
 * PeriodAuditSection — «Auditoría de jornadas» en la vista previa del periodo
 * (PR3). Una fila por jornada con lo que registró: clase, ediciones,
 * conflictos, cierre automático, sello y huecos. Cada fila abre la auditoría
 * de la jornada. Solo presenta.
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { IntegrityBadge } from "../ui/IntegrityBadge";
import { SettingsGroup } from "../ui/SettingsGroup";
import { SettingsRow } from "../ui/SettingsRow";
import { TOKENS, FONT } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import type { PeriodAuditRow } from "../../core/selectors";
import { t, useLanguage } from "../../i18n";

function summary(r: PeriodAuditRow): string {
  const parts: string[] = [];
  if (r.edits) parts.push(t("audit.period.edits", { n: r.edits }));
  if (r.conflictsOpen) parts.push(t("audit.period.conflictsOpen", { n: r.conflictsOpen }));
  if (r.conflictsResolved) parts.push(t("audit.period.conflictsResolved", { n: r.conflictsResolved }));
  if (r.autoClosed) parts.push(t("audit.period.autoClosed"));
  if (r.trailGaps + r.monitoringGaps) parts.push(t("audit.period.gaps", { n: r.trailGaps + r.monitoringGaps }));
  return parts.length ? parts.join(" · ") : t("audit.period.clean");
}

interface Props {
  rows: PeriodAuditRow[];
  loading?: boolean;
  error?: boolean;
  onOpen: (sessionId: number) => void;
}

export function PeriodAuditSection({ rows, loading, error, onOpen }: Props) {
  useLanguage();
  const { colors } = useTheme();
  return (
    <SettingsGroup title={t("audit.title").toUpperCase()} testID="period-audit">
      {loading && rows.length === 0 ? (
        <View style={styles.statePad}>
          <Text style={[styles.caption, { color: colors.text.muted }]}>{t("common.loading")}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={styles.statePad}>
          <Text style={[styles.caption, { color: colors.statusText.warning }]}>{t("common.loadError")}</Text>
        </View>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <View style={styles.statePad}>
          <Text style={[styles.caption, { color: colors.text.muted }]}>{t("audit.period.empty")}</Text>
        </View>
      ) : null}
      {rows.map((r) => {
        const icon = r.integrityClass === "VALID" ? "shield-checkmark-outline" : r.integrityClass === "CONFLICT" ? "alert-circle-outline" : "create-outline";
        const iconTone = r.integrityClass === "VALID" ? "success" : r.integrityClass === "CONFLICT" ? "danger" : "warning";
        return (
          <SettingsRow
            key={r.sessionId}
            testID={`period-audit-${r.sessionId}`}
            icon={icon}
            iconTone={iconTone}
            title={r.dateString}
            subtitle={summary(r)}
            value={t(`audit.sealShort.${r.seal}`)}
            valueTone={r.seal === "MISMATCH" ? "warning" : "default"}
            rightSlot={<IntegrityBadge integrity={r.integrityClass} />}
            chevron
            accessibilityLabel={`${t("audit.open")} · ${r.dateString}`}
            onPress={() => onOpen(r.sessionId)}
          />
        );
      })}
    </SettingsGroup>
  );
}

const styles = StyleSheet.create({
  statePad: { paddingHorizontal: TOKENS.spacing.md, paddingVertical: TOKENS.spacing.md },
  caption: { ...FONT.caption },
});
