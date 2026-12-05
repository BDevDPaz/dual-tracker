/**
 * support/index.tsx — Soporte dentro de Ajustes: manual, FAQ, problemas,
 * estados, práctica, versión y diagnóstico. Todo el texto sale de t().
 */
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { PermissionGuidancePanel } from "../../src/components/blocks/PermissionGuidancePanel";
import { Card, DetailRow, GroupedCard, SAFE_EDGES, ScreenScroll, Section } from "../../src/components/ui";
import { LanguageSwitch } from "../../src/components/support/LanguageSwitch";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useBusyAction, useWorkTracker } from "../../src/core/hooks";
import { useToast } from "../../src/context/ToastContext";
import { t, useLanguage } from "../../src/i18n";
import { FAQ_IDS, FLOW_IDS, INTEGRITY_IDS, MACHINE_STATE_IDS, SCREEN_IDS, TROUBLE_IDS } from "../../src/support/catalog";
import { resetTips } from "../../src/support/tips";
import { currentVersionLine } from "../../src/support/versionLine";
import { troubleGuidance } from "../../src/utils/permissionGuidance";

export default function SupportIndexScreen() {
  useLanguage();
  const { colors } = useTheme();
  const router = useRouter();
  const { emit } = useWorkTracker();
  const { showToast } = useToast();
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [openTrouble, setOpenTrouble] = useState<string | null>(null);
  const { busy, run } = useBusyAction();
  const settings = useBusyAction();

  const share = () =>
    run(async () => {
      const res = await emit({ type: "EXPORT_SUPPORT_DIAGNOSTIC" });
      showToast(res.ok ? t("support.export.ok") : t("support.export.fail"), res.ok ? "success" : "error", undefined, (lang) => ({
        title: t(res.ok ? "support.export.ok" : "support.export.fail", {}, lang),
      }));
      return res;
    });

  const onResetTips = async () => {
    await resetTips();
    showToast(t("support.tips.resetDone"), "success", undefined, (lang) => ({ title: t("support.tips.resetDone", {}, lang) }));
  };

  return (
    <ScreenScroll edges={SAFE_EDGES.stack}>
      <LanguageSwitch />
      <Text style={[styles.blurb, { color: colors.text.secondary }]}>{t("support.blurb")}</Text>

      <GroupedCard title={t("support.manual")} style={styles.group}>
        {FLOW_IDS.map((id) => (
          <DetailRow
            key={id}
            icon="book-outline"
            iconTone="primary"
            title={t(`support.flows.${id}.title`)}
            chevron
            onPress={() => router.push(`/support/guide/${id}`)}
          />
        ))}
      </GroupedCard>

      <GroupedCard title={t("support.screensTitle")} style={styles.group}>
        {SCREEN_IDS.map((id) => (
          <DetailRow
            key={id}
            icon="compass-outline"
            iconTone="info"
            title={t(`support.screens.${id}.title`)}
            chevron
            onPress={() => router.push(`/support/guide/${id}`)}
          />
        ))}
      </GroupedCard>

      <Section title={t("support.faqTitle")}>
        {FAQ_IDS.map((id) => (
          <Card key={id} style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: openFaq === id }}
              onPress={() => setOpenFaq((cur) => (cur === id ? null : id))}
              style={styles.troubleHeader}
            >
              <Text style={[styles.question, { color: colors.text.primary }]}>{t(`support.faq.${id}.q`)}</Text>
            </Pressable>
            {openFaq === id ? <Text style={[styles.answer, { color: colors.text.secondary }]}>{t(`support.faq.${id}.a`)}</Text> : null}
          </Card>
        ))}
      </Section>

      <Section title={t("support.troubleTitle")}>
        {TROUBLE_IDS.map((id) => {
          const guide = troubleGuidance(id);
          return (
            <Card key={id} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: openTrouble === id }}
                onPress={() => setOpenTrouble((cur) => (cur === id ? null : id))}
                style={styles.troubleHeader}
              >
                <Text style={[styles.question, { color: colors.text.primary }]}>{t(`support.trouble.${id}.title`)}</Text>
              </Pressable>
              {openTrouble === id ? (
                <View style={styles.answerBlock}>
                  <Text style={[styles.answer, { color: colors.text.secondary }]}>{t(`support.trouble.${id}.body`)}</Text>
                  {guide ? (
                    <PermissionGuidancePanel
                      body={t(guide.bodyKey)}
                      steps={guide.stepKeys.map((key) => t(key))}
                      extras={guide.extraKeys.map((key) => t(key))}
                      actionLabel={t(guide.actionLabelKey)}
                      accessibilityLabel={t("a11y.permissionSettings", { title: t(guide.titleKey) })}
                      disabled={settings.busy}
                      onAction={() => void settings.run(() => emit({ type: "OPEN_OS_SETTINGS", target: guide.target }))}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
          );
        })}
      </Section>

      <Section title={t("support.glossaryTitle")}>
        <Card style={styles.card}>
          {MACHINE_STATE_IDS.map((id) => (
            <View key={id} style={styles.gloss}>
              <Text style={[styles.question, { color: colors.text.primary }]}>{t(`states.${id}.label`)}</Text>
              <Text style={[styles.answer, { color: colors.text.secondary }]}>{t(`support.glossary.machine.${id}`)}</Text>
            </View>
          ))}
          {INTEGRITY_IDS.map((id) => (
            <View key={id} style={styles.gloss}>
              <Text style={[styles.question, { color: colors.text.primary }]}>{t(`integrity.${id}`)}</Text>
              <Text style={[styles.answer, { color: colors.text.secondary }]}>{t(`support.glossary.integrity.${id}`)}</Text>
            </View>
          ))}
          <Text style={[styles.answer, { color: colors.text.secondary }]}>{t("support.glossary.manualPatch")}</Text>
        </Card>
      </Section>

      <GroupedCard
        style={styles.group}
        footer={
          <Text style={[styles.about, { color: colors.text.muted }]}>
            {currentVersionLine()}
          </Text>
        }
      >
        <DetailRow
          icon="school-outline"
          iconTone="primary"
          title={t("support.practice.enter")}
          chevron
          onPress={() => router.push("/support/practice")}
        />
        <DetailRow
          icon="refresh-outline"
          iconTone="neutral"
          title={t("support.tips.reset")}
          chevron
          onPress={() => void onResetTips()}
        />
        <DetailRow
          icon="share-outline"
          iconTone="info"
          title={t("support.export.action")}
          disabled={busy}
          chevron
          onPress={() => void share()}
        />
      </GroupedCard>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  blurb: { ...FONT.body },
  group: { marginBottom: TOKENS.spacing.sm },
  card: { padding: TOKENS.spacing.md, gap: TOKENS.spacing.sm, marginBottom: TOKENS.spacing.sm },
  troubleHeader: { minHeight: TOKENS.layout.minTouchTarget, justifyContent: "center" },
  question: { ...FONT.bodyStrong },
  answer: { ...FONT.body },
  answerBlock: { gap: TOKENS.spacing.sm },
  gloss: { gap: TOKENS.spacing.xxs, marginBottom: TOKENS.spacing.sm },
  about: { ...FONT.caption, textAlign: "center", paddingTop: TOKENS.spacing.xs },
});
