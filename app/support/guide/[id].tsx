/**
 * Guía de una pantalla o recorrido paso a paso. El id es una clave del catálogo.
 */
import { StyleSheet, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, DetailRow, EmptyState, GroupedCard, SAFE_EDGES, ScreenScroll } from "../../../src/components/ui";
import { LanguageSwitch } from "../../../src/components/support/LanguageSwitch";
import { Walkthrough } from "../../../src/components/support/Walkthrough";
import { TOKENS, FONT } from "../../../src/constants/theme";
import { useTheme } from "../../../src/context/ThemeContext";
import { t, useLanguage } from "../../../src/i18n";
import { FLOWS, SCREEN_GUIDES } from "../../../src/support/catalog";
import { isFlowId, isScreenId } from "../../../src/support/types";

export default function GuideScreen() {
  useLanguage();
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const key = String(id ?? "");

  if (isFlowId(key)) {
    const flow = FLOWS[key];
    return (
      <ScreenScroll edges={SAFE_EDGES.stack}>
        <LanguageSwitch />
        <Walkthrough key={key} title={flow.title} steps={flow.steps} practiceFlow={key} emblem={key === "arrival" ? "arrival" : undefined} />
      </ScreenScroll>
    );
  }

  if (!isScreenId(key)) {
    return (
      <ScreenScroll edges={SAFE_EDGES.stack}>
        <EmptyState title={t("support.missing")} icon="help-circle-outline" />
        <Button label={t("support.open")} onPress={() => router.replace("/support")} />
      </ScreenScroll>
    );
  }

  const guide = SCREEN_GUIDES[key];
  return (
    <ScreenScroll edges={SAFE_EDGES.stack}>
      <LanguageSwitch />
      <Text style={[styles.intro, { color: colors.text.secondary }]}>{t(guide.intro)}</Text>
      <Walkthrough key={key} title={guide.title} steps={guide.steps} />
      {guide.flows.length > 0 ? (
        <GroupedCard title={t("support.related")} style={styles.relatedGroup}>
          {guide.flows.map((flowId) => (
            <DetailRow
              key={flowId}
              icon="book-outline"
              iconTone="primary"
              title={t(FLOWS[flowId].title)}
              chevron
              onPress={() => router.push(`/support/guide/${flowId}`)}
            />
          ))}
        </GroupedCard>
      ) : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  intro: { ...FONT.body },
  relatedGroup: { marginTop: TOKENS.spacing.md },
});
