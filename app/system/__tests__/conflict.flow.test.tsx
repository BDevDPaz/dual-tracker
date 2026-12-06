import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { ToastProvider } from "../../../src/context/ToastContext";
import { StoreActions } from "../../../src/core/store";
import { t } from "../../../src/i18n";
import { PersistenceService } from "../../../src/services/persistence/PersistenceService";
import { SettingsService } from "../../../src/services/persistence/SettingsService";
import { SessionEngineService } from "../../../src/services/domain/SessionEngineService";
import { mustDispatch, seedWorld, startAndArrive } from "../../../test/helpers";
import { HOUR } from "../../../test/fixtures/session.fixture";
import { time } from "../../../test/time";
import ConflictScreen from "../conflict";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useNavigation: () => ({ addListener: () => () => undefined }),
  useFocusEffect: () => undefined,
}));

async function hydrate() {
  const snapshot = await PersistenceService.loadSnapshot();
  StoreActions.hydrated({
    sessions: snapshot.sessions,
    sites: snapshot.sites,
    packs: snapshot.packs,
    sharedPackIds: [],
    settings: await SettingsService.load(),
    osKillDetected: false,
    hasPin: false,
    pinOrigin: "LOCAL",
    nowMs: time.now(),
  });
}

describe("Resolver conflicto · edición directa", () => {
  test("CLOCK_DRIFT abre EditSessionModal directo, prellena la nota y habilita Aceptar ajuste manual", async () => {
    const { siteA } = await seedWorld();
    await startAndArrive(siteA);
    time.travel(3 * HOUR);
    await SessionEngineService.dispatch({ type: "INTEGRITY_DEGRADE", cause: "CLOCK_DRIFT" }, "SYSTEM");
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL" });
    await hydrate();

    render(
      <ToastProvider>
        <ConflictScreen />
      </ToastProvider>,
    );

    expect(await screen.findByText(t("conflict.keepGps"))).toBeTruthy();

    // Tocar "Corregir hora" abre EditSessionModal directo en Resolver conflicto.
    fireEvent.press(screen.getByText(t("conflict.acceptManual")));
    const startInput = await screen.findByTestId("edit-start");
    fireEvent.changeText(startInput, "07:50");
    fireEvent.changeText(screen.getByTestId("edit-note"), "Ajuste real de entrada");

    await act(async () => {
      fireEvent.press(screen.getByText(t("common.save")));
    });

    // Sin salir de Resolver conflicto, aparece la comparación, la nota prellenada y Aceptar ajuste manual.
    await waitFor(() => expect(screen.getByText(t("conflict.applyManual"))).toBeTruthy());
    expect(screen.getByText(t("conflict.editTime"))).toBeTruthy();
    expect(screen.getByDisplayValue("Ajuste real de entrada")).toBeTruthy();
  });
});
