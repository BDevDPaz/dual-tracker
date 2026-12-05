/**
 * ConsentActions — H-5: retirar el consentimiento y repetir el alta, cada uno
 * con confirmación por deslizamiento. Se integra como filas SettingsRow en Ajustes
 * y en app/legal/disclosure.tsx.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { FONT, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { useBusyAction, useWorkTracker } from "../../core/hooks";
import { selectActiveSession, selectNeedsDisclaimer, selectNeedsOnboarding } from "../../core/selectors";
import { t, useLanguage } from "../../i18n";
import { ConfirmActionModal } from "../modals/ConfirmActionModal";
import { SettingsRow } from "../ui/SettingsRow";

type Pending = "WITHDRAW_CONSENT" | "REPEAT_ONBOARDING" | null;

export function ConsentActions() {
  useLanguage();
  const router = useRouter();
  const { state, emit } = useWorkTracker();
  const { busy, run } = useBusyAction();
  const [pending, setPending] = useState<Pending>(null);
  const { colors } = useTheme();
  const openSession = selectActiveSession(state) !== null;
  const canWithdraw = !selectNeedsDisclaimer(state);
  const canRepeat = !selectNeedsOnboarding(state);
  if (!canWithdraw && !canRepeat) return null;

  const confirm = () =>
    run(async () => {
      if (!pending) return { ok: true as const };
      const res = await emit({ type: pending });
      setPending(null);
      if (res.ok) router.replace("/");
      return res;
    });

  return (
    <View style={styles.root} testID="consent-actions">
      {openSession ? (
        <Text style={[styles.hint, { color: colors.statusText.warning }]} testID="consent-open-session">
          {t("legal.openSessionBlocked")}
        </Text>
      ) : null}
      {canRepeat ? (
        <SettingsRow
          icon="refresh-outline"
          iconTone="warning"
          title={t("legal.repeat")}
          chevron
          onPress={busy ? undefined : () => setPending("REPEAT_ONBOARDING")}
          testID="consent-repeat"
        />
      ) : null}
      {canWithdraw ? (
        <SettingsRow
          icon="alert-circle-outline"
          iconTone="danger"
          title={t("legal.withdraw")}
          chevron
          onPress={busy ? undefined : () => setPending("WITHDRAW_CONSENT")}
          testID="consent-withdraw"
        />
      ) : null}
      <ConfirmActionModal
        visible={pending === "WITHDRAW_CONSENT"}
        title={t("legal.withdrawTitle")}
        description={t("legal.withdrawBody")}
        confirmLabel={t("legal.withdrawConfirm")}
        tone="danger"
        requireSwipe
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirm()}
      />
      <ConfirmActionModal
        visible={pending === "REPEAT_ONBOARDING"}
        title={t("legal.repeatTitle")}
        description={t("legal.repeatBody")}
        confirmLabel={t("legal.repeatConfirm")}
        tone="warning"
        requireSwipe
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirm()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: TOKENS.spacing.xs },
  hint: { ...FONT.caption, paddingHorizontal: TOKENS.spacing.md, paddingTop: TOKENS.spacing.xs },
});
