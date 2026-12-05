import React from "react";
import { Input } from "../ui/Input";
import { t , useLanguage } from "../../i18n";
import { parseSiteRadius } from "../../utils/siteRadius";

type InputProps = React.ComponentProps<typeof Input>;

/** Radio en metros: teclado numérico, error si ≤ 0 y advertencia no bloqueante si < 100 m. */
export function SiteRadiusField({ value, onChangeText, ...rest }: InputProps) {
  useLanguage();
  const text = typeof value === "string" ? value : "";
  const parsed = parseSiteRadius(text);
  const invalid = parsed === null;
  const lowWarning = parsed !== null && parsed < 100 ? t("sites.radiusLowWarning") : undefined;
  return (
    <Input
      {...rest}
      label={rest.label ?? t("sites.radius")}
      keyboardType="numeric"
      value={value}
      onChangeText={onChangeText}
      hint={rest.hint ?? lowWarning}
      error={rest.error ?? (invalid ? t("sites.radiusInvalid") : undefined)}
    />
  );
}
