/** OperationalHeroCard — CTAs apilados en pantallas < 360 dp y línea de siguiente acción. */
import React from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { getSessionStateUI } from "../../../core/selectors";
import { setLanguage } from "../../../i18n";
import { spokenDuration } from "../../../i18n/labels";
import { OperationalHeroCard } from "../OperationalHeroCard";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: jest.fn() }));
const mockDims = useWindowDimensions as unknown as jest.Mock;

const props = (state: Parameters<typeof getSessionStateUI>[0]) => ({
  ui: getSessionStateUI(state),
  destination: "Obra",
  timeString: "1h 0m",
  earnings: "$25.00",
  onPrimaryAction: jest.fn(),
  onSecondaryAction: jest.fn(),
});

const direction = () => (StyleSheet.flatten(screen.getByTestId("hero-actions").props.style) as { flexDirection: string }).flexDirection;

describe("OperationalHeroCard", () => {
  test("ancho ≥ 360: CTAs en fila", () => {
    mockDims.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1 });
    render(<OperationalHeroCard {...props("ACTIVA")} />);
    expect(direction()).toBe("row");
    // Desde #50 (P2) la píldora de estado con el símbolo de llegada vive en el Nivel 2 («Ver detalles»).
    expect(screen.queryByTestId("arrival-mark", { includeHiddenElements: true })).toBeNull();
    fireEvent.press(screen.getByTestId("hero-details-toggle"));
    expect(screen.getByTestId("arrival-mark", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId("hero-timer").props.accessibilityLabel).toBe(spokenDuration("1h 0m"));
  });

  test("ancho < 360: CTAs apilados y tipografía ≥ 16", () => {
    mockDims.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1 });
    render(<OperationalHeroCard {...props("ACTIVA")} />);
    expect(direction()).toBe("column");
    const timer = StyleSheet.flatten(screen.getByTestId("hero-timer").props.style) as { fontSize: number; fontVariant: string[] };
    expect(timer.fontSize).toBeGreaterThanOrEqual(16);
    expect(timer.fontVariant).toContain("tabular-nums");
  });

  test("ESPERANDO: línea de siguiente acción en lugar del hueco vacío", () => {
    mockDims.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1 });
    render(<OperationalHeroCard {...props("ESPERANDO")} nextAction="Siguiente: llegar a Obra · geocerca vigilando" />);
    expect(screen.getByTestId("hero-next-action")).toBeTruthy();
    expect(screen.getByText("Siguiente: llegar a Obra · geocerca vigilando")).toBeTruthy();
    expect(screen.queryByTestId("hero-timer")).toBeNull();
    expect(screen.queryByTestId("arrival-mark")).toBeNull();
  });

  test("«Ver detalles» sale de i18n (common.showDetails/hideDetails) en ES y EN", () => {
    mockDims.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1 });
    try {
      render(<OperationalHeroCard {...props("ACTIVA")} />);
      expect(screen.getByText("Ver detalles")).toBeTruthy();
      fireEvent.press(screen.getByTestId("hero-details-toggle"));
      expect(screen.getByText("Ocultar detalles")).toBeTruthy();
      screen.unmount();
      setLanguage("en");
      render(<OperationalHeroCard {...props("ACTIVA")} />);
      expect(screen.getByText("Show details")).toBeTruthy();
      fireEvent.press(screen.getByTestId("hero-details-toggle"));
      expect(screen.getByText("Hide details")).toBeTruthy();
    } finally {
      setLanguage("es");
    }
  });

  test("startedLabel muestra la hora de entrada o inicio en Nivel 1", () => {
    mockDims.mockReturnValue({ width: 390, height: 800, scale: 2, fontScale: 1 });
    render(<OperationalHeroCard {...props("ACTIVA")} startedLabel="Entrada 06:40 PM" />);
    expect(screen.getByTestId("hero-started-at")).toHaveTextContent("Entrada 06:40 PM");
  });
});
