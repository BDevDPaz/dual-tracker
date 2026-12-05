/**
 * legal/disclosure.tsx — Texto vigente del descargo (Producto §5.17).
 * Solo lectura. Misma fuente que el wizard (DualDisclosureService vía
 * queries); no es un duplicado en duro. H-5: debajo, retirar el
 * consentimiento o repetir el alta (ConsentActions, con confirmación); el
 * texto sigue siendo de solo lectura.
 */
import { Linking, StyleSheet, Text } from "react-native";
import { Button, SAFE_EDGES, ScreenScroll } from "../../src/components/ui";
import { ConsentActions } from "../../src/components/legal/ConsentActions";
import { DisclosureContent } from "../../src/components/legal/DisclosureContent";
import { PRIVACY_CONTACT_EMAIL, PRIVACY_POLICY_URL } from "../../src/constants/app";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useWorkTracker } from "../../src/core/hooks";
import { getLanguage, t , useLanguage } from "../../src/i18n";
import { formatDate } from "../../src/utils/dateUtils";

export default function LegalDisclosureScreen() {
  useLanguage();
  const { colors } = useTheme();
  const { state, queries } = useWorkTracker();
  const acceptedAt = state.settings.device.disclosureAcceptedAtMs;
  const privacyUrl = PRIVACY_POLICY_URL;
  const privacyEmail = PRIVACY_CONTACT_EMAIL;
  return (
    <ScreenScroll edges={SAFE_EDGES.stack} keyboard={false}>
      <DisclosureContent content={queries.disclosure(getLanguage())} />
      {privacyUrl ? (
        <Button
          label={t("onboarding.privacyPolicyLink")}
          variant="ghost"
          size="sm"
          onPress={() => void Linking.openURL(privacyUrl)}
          testID="legal-privacy-link"
        />
      ) : null}
      {privacyEmail ? (
        <Button
          label={`${t("legal.privacyContact")}: ${privacyEmail}`}
          variant="ghost"
          size="sm"
          onPress={() => void Linking.openURL(`mailto:${privacyEmail}`)}
          testID="legal-privacy-email"
        />
      ) : null}
      {acceptedAt ? (
        <Text style={[styles.caption, { color: colors.text.muted }]}>
          ✓ {state.settings.device.disclosureAcceptedVersion} · {formatDate(acceptedAt)}
        </Text>
      ) : null}
      <ConsentActions />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  caption: { ...FONT.caption, marginTop: TOKENS.spacing.md },
});
