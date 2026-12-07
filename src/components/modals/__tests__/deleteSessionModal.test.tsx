import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { DeleteSessionModal } from "../DeleteSessionModal";
import { ScreenStatusBanner } from "../../blocks/ScreenStatusBanner";
import { t, setLanguage } from "../../../i18n";

describe("REM-09 / UI Fase 1", () => {
  beforeEach(() => setLanguage("es"));

  test("DeleteSessionModal muestra error cuando onUnlockPin retorna false y lo limpia al editar", async () => {
    const onUnlockPin = jest.fn().mockResolvedValue(false);
    render(
      <DeleteSessionModal
        visible
        adminLocked
        onUnlockPin={onUnlockPin}
        onCancel={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );
    fireEvent.changeText(screen.getByTestId("delete-admin-pin"), "123456");
    fireEvent.press(screen.getByText(t("settings.unlock")));
    await waitFor(() => expect(onUnlockPin).toHaveBeenCalledWith("123456"));
    expect(await screen.findByText(t("settings.pinIncorrect"))).toBeTruthy();

    fireEvent.changeText(screen.getByTestId("delete-admin-pin"), "654321");
    expect(screen.queryByText(t("settings.pinIncorrect"))).toBeNull();
  });

  test("ScreenStatusBanner renderiza estado error y dispara reintento al pulsar", () => {
    const onRetry = jest.fn();
    render(<ScreenStatusBanner status="error" onPress={onRetry} />);
    const msg = screen.getByText(t("common.loadError"));
    expect(msg).toBeTruthy();
    fireEvent.press(msg);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
