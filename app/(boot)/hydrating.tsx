/**
 * (boot)/hydrating.tsx — Rehidratación (Producto §5.2).
 * Marca centrada + "Restaurando expediente…". Nunca ofrece "Iniciar jornada".
 * Cuando el store queda hidratado navega directo al destino resuelto por
 * `initialHref`, evitando el rebote intermedio por `/`.
 */
import { useEffect } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AppBrandTitle, Button } from "../../src/components/ui";
import { HelpButton } from "../../src/components/support/HelpButton";
import { TOKENS, FONT } from "../../src/constants/theme";
import { useTheme } from "../../src/context/ThemeContext";
import { useWorkTracker } from "../../src/core/hooks";
import { initialHref } from "../../src/core/initialRoute";
import { selectBootError, selectHasConflict, selectIsHydrated, selectNeedsDisclaimer, selectNeedsOnboarding } from "../../src/core/selectors";
import { boot } from "../../src/core/boot";
import { t , useLanguage } from "../../src/i18n";

export default function HydratingScreen() {
  useLanguage();
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkTracker();
  const hydrated = selectIsHydrated(state);
  const bootError = selectBootError(state);

  useEffect(() => {
    if (!hydrated || bootError) return;
    router.replace(
      initialHref({
        hydrated,
        bootError,
        needsOnboarding: selectNeedsOnboarding(state),
        needsDisclaimer: selectNeedsDisclaimer(state),
        hasConflict: selectHasConflict(state),
        onboardingStep: state.settings.device.onboardingStep ?? null,
      }),
    );
  }, [hydrated, bootError, state, router]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.help}>
        <HelpButton screen="boot" />
      </View>
      <AppBrandTitle />
      {bootError ? (
        <>
          <Text style={[styles.status, { color: colors.statusText.danger }]}>{t("boot.error")}</Text>
          <Button label={t("common.retry")} variant="secondary" onPress={() => void boot()} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.primary} style={styles.spinner} />
          <Text style={[styles.status, { color: colors.text.secondary }]}>{t("boot.restoring")}</Text>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: TOKENS.spacing.xl, gap: TOKENS.spacing.lg },
  help: { position: "absolute", top: TOKENS.spacing.lg, right: TOKENS.spacing.lg },
  spinner: { marginTop: TOKENS.spacing.xl },
  status: { ...FONT.caption, textAlign: "center" },
});
