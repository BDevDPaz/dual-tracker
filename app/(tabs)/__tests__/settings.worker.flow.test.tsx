/**
 * Ajustes · pestaña Trabajador: contacto de emergencia, días laborales,
 * horario de silencio, sonido y vibración (UI + persistencia + runtime).
 */
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { ToastProvider } from "../../../src/context/ToastContext";
import { StoreActions } from "../../../src/core/store";
import { t } from "../../../src/i18n";
import { PersistenceService } from "../../../src/services/persistence/PersistenceService";
import { SettingsService } from "../../../src/services/persistence/SettingsService";
import { isInQuietHours, nextWorkdayOffsetDays } from "../../../src/services/runtime/monitoring/NotificationService";
import { haptics, VibrationPref } from "../../../src/components/ui/motion";
import { time } from "../../../test/time";
import SettingsScreen from "../settings";

jest.mock("expo-router", () => {
  const ReactNs = require("react") as typeof import("react");
  function Stack() {
    return null;
  }
  Stack.Screen = function Screen() {
    return null;
  };
  return {
    Stack,
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
    useLocalSearchParams: () => ({}),
    useNavigation: () => ({ setOptions: jest.fn(), addListener: () => () => undefined }),
    useFocusEffect: (cb: () => void | (() => void)) => {
      ReactNs.useEffect(() => {
        const clean = cb();
        return typeof clean === "function" ? clean : undefined;
      }, [cb]);
    },
  };
});

async function hydrate() {
  await PersistenceService.init();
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

describe("Ajustes · pestaña Trabajador", () => {
  afterEach(() => {
    VibrationPref.set(true);
  });

  test("guarda contacto de emergencia, días laborales, horario de silencio, sonido y vibración", async () => {
    await hydrate();
    render(
      <ToastProvider>
        <SettingsScreen />
      </ToastProvider>,
    );

    fireEvent.changeText(screen.getByLabelText(t("settings.emergency.name")), "Carlos Ruiz");
    fireEvent.changeText(screen.getByLabelText(t("settings.emergency.phone")), "+1 323 555 0144");

    // Desactivar domingo ("D") en días laborales
    fireEvent.press(screen.getByText(t("settings.workDays.short.0")));

    // Apagar sonido y vibración, encender horario de silencio
    fireEvent.press(screen.getByLabelText(t("settings.alerts.sound")));
    fireEvent.press(screen.getByLabelText(t("settings.alerts.vibration")));
    fireEvent.press(screen.getByLabelText(t("settings.quietHours.enabled")));

    fireEvent.changeText(screen.getByLabelText(t("settings.quietHours.start")), "23:00");
    fireEvent.changeText(screen.getByLabelText(t("settings.quietHours.end")), "06:00");

    await act(async () => {
      fireEvent.press(screen.getByText(t("common.save")));
    });

    await waitFor(async () => {
      const loaded = await SettingsService.load();
      expect(loaded.profile.emergencyContactName).toBe("Carlos Ruiz");
      expect(loaded.profile.emergencyContactPhone).toBe("+1 323 555 0144");
      expect(loaded.profile.workDays).toEqual([1, 2, 3, 4, 5, 6]);
      expect(loaded.profile.soundEnabled).toBe(false);
      expect(loaded.profile.vibrationEnabled).toBe(false);
      expect(loaded.profile.quietHoursEnabled).toBe(true);
      expect(loaded.profile.quietHoursStart).toBe("23:00");
      expect(loaded.profile.quietHoursEnd).toBe("06:00");
    });

    const spy = jest.spyOn(Haptics, "impactAsync").mockResolvedValue(undefined);
    haptics.impact(Haptics.ImpactFeedbackStyle.Light, false);
    expect(spy).not.toHaveBeenCalled();
  }, 15_000);

  test("helpers de horario de silencio y próximo día laboral", () => {
    // Ventana nocturna 22:00 - 07:00
    const profile = { quietHoursEnabled: true, quietHoursStart: "22:00", quietHoursEnd: "07:00" };
    // 23:30 America/Los_Angeles (2026-12-03T23:30:00-08:00)
    expect(isInQuietHours(Date.parse("2026-12-04T07:30:00Z"), profile, "America/Los_Angeles")).toBe(true);
    // 14:00 America/Los_Angeles
    expect(isInQuietHours(Date.parse("2026-12-03T22:00:00Z"), profile, "America/Los_Angeles")).toBe(false);

    // Viernes (5) después de la hora objetivo, con L-V activos -> lunes (+3 días)
    expect(nextWorkdayOffsetDays(5, [1, 2, 3, 4, 5], 9 * 60, 7 * 60, false)).toBe(3);
    // Lunes (1) antes de la hora objetivo -> hoy (0)
    expect(nextWorkdayOffsetDays(1, [1, 2, 3, 4, 5], 6 * 60, 7 * 60, false)).toBe(0);
    // Sin días laborales -> null
    expect(nextWorkdayOffsetDays(1, [], 6 * 60, 7 * 60, false)).toBeNull();
  });
});
