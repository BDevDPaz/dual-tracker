import React from "react";
import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { DetailRow, GroupedCard, SegmentedControl, StepperRow } from "../index";

describe("UI · Base compartida (Fase 1)", () => {
  test("GroupedCard renderiza headerRight, footer y colapsable", () => {
    const onToggle = jest.fn();
    render(
      <GroupedCard
        title="Resumen"
        headerRight={<Text testID="hdr-badge">OK</Text>}
        footer={<Text testID="card-footer">Pie de tarjeta</Text>}
      >
        <DetailRow title="Horas" value="8.00 h" />
      </GroupedCard>,
    );
    expect(screen.getByTestId("hdr-badge")).toBeTruthy();
    expect(screen.getByTestId("card-footer")).toBeTruthy();
    expect(screen.getByText("Horas")).toBeTruthy();

    render(
      <GroupedCard title="Plegable" collapsible expanded={false} onToggle={onToggle}>
        <DetailRow title="Oculto" />
      </GroupedCard>,
    );
    expect(screen.queryByText("Oculto")).toBeNull();
    fireEvent.press(screen.getByText("Plegable"));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  test("DetailRow respeta disabled y muestra variantes valueTone, mono y destructive", () => {
    const onDisabledPress = jest.fn();
    const onEnabledPress = jest.fn();
    render(
      <>
        <DetailRow
          testID="row-disabled"
          title="Bloqueada"
          disabled
          onPress={onDisabledPress}
        />
        <DetailRow
          testID="row-enabled"
          title="Activa"
          onPress={onEnabledPress}
        />
        <DetailRow
          testID="row-hash"
          title="Hash"
          value="abcd1234"
          valueTone="primary"
          mono
          destructive
        />
      </>,
    );

    expect(screen.getByTestId("row-disabled").props.accessibilityState?.disabled).toBe(true);
    expect(onDisabledPress).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("row-enabled"));
    expect(onEnabledPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("abcd1234")).toBeTruthy();
  });

  test("SegmentedControl scrollable renderiza 5 opciones y emite onChange", () => {
    const onChange = jest.fn();
    render(
      <SegmentedControl
        scrollable
        label="Periodo"
        value="A"
        onChange={onChange}
        options={[
          { value: "A", label: "Semana actual" },
          { value: "B", label: "Semana anterior" },
          { value: "C", label: "Quincena" },
          { value: "D", label: "Mes" },
          { value: "E", label: "Fechas" },
        ]}
      />,
    );
    fireEvent.press(screen.getByText("Quincena"));
    expect(onChange).toHaveBeenCalledWith("C");
  });

  test("StepperRow respeta disabled global e icon opcional", () => {
    const onInc = jest.fn();
    const onDec = jest.fn();
    render(
      <StepperRow
        icon="locate-outline"
        title="Radio"
        valueLabel="200 m"
        canDecrement
        canIncrement
        disabled
        onDecrement={onDec}
        onIncrement={onInc}
      />,
    );
    expect(screen.getByLabelText("Radio +").props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByLabelText("Radio -").props.accessibilityState?.disabled).toBe(true);
    expect(onInc).not.toHaveBeenCalled();
    expect(onDec).not.toHaveBeenCalled();
  });
});
