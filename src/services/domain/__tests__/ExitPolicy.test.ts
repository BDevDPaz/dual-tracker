/**
 * ExitPolicy — Pruebas unitarias de decisión de salida en dominio (PR 3, D1).
 */
import { classifyExpiredExitIntegrity, confirmExitDecision, evaluateExpiredExit } from "../ExitPolicy";

describe("ExitPolicy", () => {
  test("confirmExitDecision: tira rebotes, espera con <3 strikes y confirma con 3 strikes fuera", () => {
    expect(confirmExitDecision({ zone: "inside", far: false, dwellMs: 300_000, elapsedMs: 0, debounceMs: 0, strikes: 3, pendingReliable: true })).toBe("clear");
    expect(confirmExitDecision({ zone: "unknown", far: false, dwellMs: 5_000, elapsedMs: 0, debounceMs: 0, strikes: 0, pendingReliable: true })).toBe("clear");
    expect(confirmExitDecision({ zone: "outside", far: false, dwellMs: 120_000, elapsedMs: 0, debounceMs: 0, strikes: 2, pendingReliable: true })).toBe("wait");
    expect(confirmExitDecision({ zone: "outside", far: false, dwellMs: 120_000, elapsedMs: 0, debounceMs: 0, strikes: 3, pendingReliable: true })).toBe("confirm");
  });

  test("DT-07: extremeDeparture confirma con 1 strike fuera, nunca en unknown ni inside", () => {
    expect(confirmExitDecision({ zone: "outside", far: true, extremeDeparture: true, dwellMs: 10_000, elapsedMs: 0, debounceMs: 0, strikes: 1, pendingReliable: true })).toBe("confirm");
    expect(confirmExitDecision({ zone: "unknown", far: false, extremeDeparture: true, dwellMs: 120_000, elapsedMs: 0, debounceMs: 0, strikes: 1, pendingReliable: true })).toBe("wait");
    expect(confirmExitDecision({ zone: "inside", far: false, extremeDeparture: true, dwellMs: 120_000, elapsedMs: 0, debounceMs: 0, strikes: 1, pendingReliable: true })).toBe("clear");
  });

  test("evaluateExpiredExit: distingue stay_working, keep_open y auto_close", () => {
    expect(evaluateExpiredExit({ dwellMs: 30_000, minDwellMs: 90_000, outside: null })).toBe("stay_working");
    expect(evaluateExpiredExit({ dwellMs: 300_000, minDwellMs: 90_000, outside: false })).toBe("stay_working");
    expect(evaluateExpiredExit({ dwellMs: 300_000, minDwellMs: 90_000, outside: null })).toBe("keep_open");
    expect(evaluateExpiredExit({ dwellMs: 300_000, minDwellMs: 90_000, outside: true })).toBe("auto_close");
    expect(evaluateExpiredExit({ dwellMs: 30_000, minDwellMs: 90_000, outside: true })).toBe("auto_close");
  });

  test("classifyExpiredExitIntegrity: AUTO solo con política AUTO_IF_CONFIRMED_OUTSIDE + outside + primera salida fiable", () => {
    expect(
      classifyExpiredExitIntegrity({ exitDecisionExpiry: "AUTO_IF_CONFIRMED_OUTSIDE", confirmedOutside: true, firstExitReliable: true }),
    ).toEqual({ integrityClass: "AUTO", reason: "AUTO_CLOSE_ABANDONMENT" });
    expect(
      classifyExpiredExitIntegrity({ exitDecisionExpiry: "AUTO_IF_CONFIRMED_OUTSIDE", confirmedOutside: true, firstExitReliable: false }),
    ).toEqual({ integrityClass: "CONFLICT", reason: "EXIT_DECISION_EXPIRED" });
    expect(
      classifyExpiredExitIntegrity({ exitDecisionExpiry: "CONFLICT", confirmedOutside: true, firstExitReliable: true }),
    ).toEqual({ integrityClass: "CONFLICT", reason: "EXIT_DECISION_EXPIRED" });
  });
});
