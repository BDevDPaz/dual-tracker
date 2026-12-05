/** ThemeContext — fuente única de color: esquema, paletas y caída a oscuro. */
import React from "react";
import { Text, useColorScheme } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { COLORS, CONTRAST_COLORS, CONTRAST_COLORS_BY_SCHEME, PALETTE_LIGHT, TOKENS } from "../../constants/theme";
import { ThemeProvider, resolveScheme, themeFor, useTheme } from "../ThemeContext";

function Probe() {
  const { scheme, colors } = useTheme();
  return <Text testID="probe">{`${scheme}|${colors.background}|${colors.primary}`}</Text>;
}

function Prefs() {
  const { scheme, preference } = useTheme();
  const system = useColorScheme();
  return <Text testID="prefs">{`${preference}|${scheme}|${system ?? "none"}`}</Text>;
}

describe("ThemeContext", () => {
  test("sin proveedor → oscuro (compatibilidad con TOKENS)", () => {
    render(<Probe />);
    expect(screen.getByTestId("probe").props.children).toBe(`dark|${TOKENS.colors.background}|${TOKENS.colors.primary}`);
  });

  test("el perfil nuevo usa theme system y sigue el teléfono; ausente sigue en oscuro", () => {
    render(
      <ThemeProvider>
        <Prefs />
      </ThemeProvider>,
    );
    const [preference, scheme, system] = String(screen.getByTestId("prefs").props.children).split("|");
    expect(preference).toBe("system");
    expect(scheme).toBe(resolveScheme("system", system === "none" ? null : system));
    expect(themeFor("dark").scheme).toBe("dark");
  });

  test("light: Crisp Porcelain #F6F7FB, tinta #111827, relleno #F2B94B, texto dorado #92400E", () => {
    render(
      <ThemeProvider preference="light">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("probe").props.children).toBe("light|#F6F7FB|#F2B94B");
    expect(COLORS.light.text.primary).toBe("#111827");
    expect(COLORS.light.onPrimary).toBe("#14110A");
    expect(COLORS.light.goldText).toBe("#92400E");
    expect(COLORS.light.primary).toBe("#F2B94B");
    expect(PALETTE_LIGHT.obsidian).toBe("#F6F7FB");
  });

  test("system sigue al SO; lo desconocido cae a oscuro", () => {
    expect(resolveScheme("system", "light")).toBe("light");
    expect(resolveScheme("system", "dark")).toBe("dark");
    expect(resolveScheme("system", null)).toBe("dark");
    expect(themeFor("light").tokens.colors).toBe(COLORS.light);
  });

  test("alto contraste respeta esquema oscuro y claro", () => {
    const darkTheme = themeFor("dark", null, true);
    expect(darkTheme.highContrast).toBe(true);
    expect(darkTheme.scheme).toBe("dark");
    expect(darkTheme.colors.background).toBe(CONTRAST_COLORS.background);
    expect(darkTheme.colors.primary).toBe("#F6C452");
    expect(darkTheme.colors.onPrimary).toBe("#14110A");
    expect(darkTheme.colors.goldText).toBe("#F6C452");
    expect(darkTheme.colors.text.primary).toBe("#FFFFFF");
    expect(darkTheme.colors.border).toBe("#FFFFFF");
    const lightTheme = themeFor("light", null, true);
    expect(lightTheme.highContrast).toBe(true);
    expect(lightTheme.scheme).toBe("light");
    expect(lightTheme.colors.background).toBe(CONTRAST_COLORS_BY_SCHEME.light.background);
    expect(lightTheme.colors.text.primary).toBe("#000000");
    expect(lightTheme.colors.border).toBe("#000000");
  });

  test("fondos de estado son rgba fijos por tono (no `${color}15`)", () => {
    for (const v of Object.values(COLORS.dark.statusBg)) expect(v).toMatch(/^rgba\(\d+, \d+, \d+, 0\.12\)$/);
    expect(COLORS.dark.focusRing).toBe("rgba(229, 169, 60, 0.4)");
    expect(COLORS.dark.background).toBe("#090B10");
    expect(COLORS.dark.surface).toBe("#121620");
    expect(COLORS.dark.surfaceElevated).toBe("#1A202E");
    expect(COLORS.dark.input).toBe("#1A202E");
    expect(COLORS.dark.border).toBe("#252D3D");
    expect(COLORS.dark.text.secondary).toBe("#9AA4B8");
    expect(COLORS.dark.primary).toBe("#E5A93C");
    expect(COLORS.dark.onPrimary).toBe("#14110A");
    expect(COLORS.dark.status.info).toBe("#3B82F6");
    expect(COLORS.dark.status.success).toBe("#22C55E");
    expect(COLORS.dark.status.warning).toBe("#F59E0B");
    expect(COLORS.dark.status.danger).toBe("#EF4444");
    expect(COLORS.light.status.info).toBe("#2563EB");
    expect(COLORS.light.status.success).toBe("#16A34A");
    expect(COLORS.light.status.warning).toBe("#D97706");
    expect(COLORS.light.status.danger).toBe("#DC2626");
    expect(COLORS.dark.divider).toBe("#1E2534");
  });
});
