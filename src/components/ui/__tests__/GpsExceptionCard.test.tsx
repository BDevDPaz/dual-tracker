import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { t } from "../../../i18n";
import { GpsExceptionCard } from "../GpsExceptionCard";

describe("GpsExceptionCard", () => {
  test("abandono de zona explica y ofrece seguir, sin cerrar sola", () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    render(<GpsExceptionCard kind="zone_exit" onPrimary={onPrimary} onSecondary={onSecondary} />);
    expect(screen.getByText(t("gps.zoneExitBody"))).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: t("cta.stayOperating") }));
    fireEvent.press(screen.getByRole("button", { name: t("cta.confirmExit") }));
    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  test("renderiza bookkeeping.gpsAsync con hora real y confirmación manual directa", () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    render(
      <GpsExceptionCard
        kind="gps_async"
        gpsAsync={{ kind: "ARRIVAL_PENDING", sinceMs: Date.UTC(2026, 11, 3, 16, 15), lastAccuracyM: 185 }}
        onPrimary={onPrimary}
        onSecondary={onSecondary}
      />,
    );
    expect(screen.getByText(t("gps.pendingSignalTitle"))).toBeTruthy();
    expect(screen.getByText(/185 m/)).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: t("cta.confirmArrival") }));
    expect(onPrimary).toHaveBeenCalledTimes(1);
  });
});
