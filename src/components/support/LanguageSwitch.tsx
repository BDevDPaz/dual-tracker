import React from "react";
import { StyleSheet, View } from "react-native";
import { useToastOptional } from "../../context/ToastContext";
import { useWorkTracker } from "../../core/hooks";
import { selectSettings } from "../../core/selectors";
import {
  getLanguagePreference,
  setLanguagePreference,
  t,
  useLanguage,
  useLanguagePreference,
  type LanguagePreference,
} from "../../i18n";
import { SegmentedControl } from "../ui/SegmentedControl";

/** Selector de idioma (Sistema | Español | English): cambia al instante en toda la app. */
export function LanguageSwitch() {
  useLanguage();
  const activePref = useLanguagePreference();
  const toast = useToastOptional();
  const { state, emit } = useWorkTracker();
  const savedProfile = selectSettings(state).profile;
  const savedPref: LanguagePreference = savedProfile.languagePreference ?? savedProfile.language ?? "system";

  const onLanguage = async (next: LanguagePreference) => {
    if (next === activePref && next === savedPref) return;
    const prevPref = getLanguagePreference();
    setLanguagePreference(next);
    const res = await emit({ type: "SET_LANGUAGE", language: next });
    if (!res.ok) {
      setLanguagePreference(prevPref);
      toast?.showToast(t("common.actionFailed"), "error", undefined, (lang) => ({ title: t("common.actionFailed", {}, lang) }));
    }
  };

  return (
    <View style={styles.wrap}>
      <SegmentedControl
        label={t("onboarding.language")}
        value={activePref}
        onChange={(next) => void onLanguage(next)}
        options={[
          { value: "system", label: t("onboarding.languageSystem"), testID: "language-system" },
          { value: "es", label: t("onboarding.languageEs"), testID: "language-es" },
          { value: "en", label: t("onboarding.languageEn"), testID: "language-en" },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
});
