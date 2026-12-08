import React from "react";
import Svg, { Path } from "react-native-svg";
import { ICON } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { t, useLanguage } from "../../i18n";
import { PRIMARY_MARK_PATH } from "./paths";

export type BrandMarkTone = "primary" | "success" | "info" | "danger" | "warning" | "neutral";

interface BrandMarkProps {
  /** Lado en dp. Por defecto ICON.xl. */
  size?: number;
  /** Variante semántica conectada al tema activo. */
  tone?: BrandMarkTone;
  /** Sobreescritura explícita de color cuando el contexto lo requiere. */
  color?: string;
  /** Sin anuncio propio cuando el texto adyacente ya nombra la marca. */
  decorative?: boolean;
  testID?: string;
}

/**
 * Marca vectorial oficial de Dual Tracker con soporte semántico conectado a useTheme().colors:
 * primary (oro), success (semantic1), info (semantic2), danger (semantic3),
 * warning (semantic4) y neutral (semantic5).
 */
export function BrandMark({
  size = ICON.xl,
  tone = "primary",
  color,
  decorative = false,
  testID = "brand-mark",
}: BrandMarkProps) {
  useLanguage();
  const { colors } = useTheme();
  const fill =
    color ??
    (tone === "primary"
      ? colors.goldText
      : tone === "neutral"
        ? colors.text.muted
        : colors.statusText[tone]);

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      testID={testID}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : t("a11y.brandMark")}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? "no-hide-descendants" : "yes"}
    >
      <Path d={PRIMARY_MARK_PATH} fill={fill} fillRule="evenodd" clipRule="evenodd" />
    </Svg>
  );
}
