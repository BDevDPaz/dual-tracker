/**
 * ExitPolicy — Dominio (Formalización PR 3, D1).
 *
 * Evalúa decisiones de salida consumiendo únicamente señales ya calculadas:
 *   - confirmExitDecision: puerta de confirmación en curso ("clear" | "wait" | "confirm").
 *   - evaluateExpiredExit: acción al vencer el plazo de salida ("stay_working" | "keep_open" | "auto_close").
 *   - classifyExpiredExitIntegrity: clase de integridad tras expirar el plazo ("AUTO" | "CONFLICT").
 *
 * Regla de frontera: no importa GPS, Expo ni runtime.
 */

export type ExitZone = "inside" | "outside" | "unknown";
export type ExitGate = "clear" | "wait" | "confirm";
export type ExpiredExitDecision = "stay_working" | "keep_open" | "auto_close";

const DEFAULT_MIN_DWELL_BEFORE_EXIT_MS = 90_000;
const DEFAULT_EXIT_CONFIRM_STRIKES = 3;

/**
 * Qué hacer con una salida pendiente (D-01, D-26).
 * Dentro del radio, o rebote antes de la permanencia mínima: se tira ("clear").
 * Tres lecturas fuera confirman ("confirm"). El tiempo transcurrido no confirma.
 * `debounceMs` se conserva en la firma y ya no abre la salida.
 */
export function confirmExitDecision(opts: {
  zone: ExitZone;
  far: boolean;
  extremeDeparture?: boolean;
  dwellMs: number;
  elapsedMs: number;
  debounceMs: number;
  strikes: number;
  pendingReliable: boolean;
  minDwellMs?: number;
  confirmStrikes?: number;
}): ExitGate {
  void opts.debounceMs;
  void opts.pendingReliable;
  void opts.elapsedMs;
  const minDwellMs = opts.minDwellMs ?? DEFAULT_MIN_DWELL_BEFORE_EXIT_MS;
  const confirmStrikes = opts.confirmStrikes ?? DEFAULT_EXIT_CONFIRM_STRIKES;
  if (opts.zone === "inside") return "clear";
  if (opts.dwellMs < minDwellMs && !opts.far && !opts.extremeDeparture) return "clear";
  if (opts.zone === "outside" && opts.extremeDeparture && opts.strikes >= 1) return "confirm";
  if (opts.strikes >= confirmStrikes && opts.zone === "outside") return "confirm";
  return "wait";
}

/**
 * Evalúa qué hacer cuando vence el temporizador de decisión de salida (D-17):
 *  - rebote sin lectura fiable fuera → "stay_working"
 *  - lectura fiable dentro (outside === false) → "stay_working"
 *  - sin lectura fiable (outside === null) → "keep_open" (sigue en SALIDA con hoja)
 *  - lectura fiable fuera (outside === true) → "auto_close"
 */
export function evaluateExpiredExit(opts: {
  dwellMs: number;
  minDwellMs: number;
  outside: boolean | null;
}): ExpiredExitDecision {
  if (opts.dwellMs < opts.minDwellMs && opts.outside !== true) return "stay_working";
  if (opts.outside === true) return "auto_close";
  if (opts.outside === false) return "stay_working";
  return "keep_open";
}

/**
 * Clase de integridad resultante de AUTO_CLOSE con causa EXIT_DECISION_EXPIRED.
 * AUTO solo si la política es AUTO_IF_CONFIRMED_OUTSIDE, hay confirmación fuera
 * y la primera salida fue fiable; en caso contrario, CONFLICT.
 */
export function classifyExpiredExitIntegrity(opts: {
  exitDecisionExpiry: "CONFLICT" | "AUTO_IF_CONFIRMED_OUTSIDE";
  confirmedOutside: boolean | null;
  firstExitReliable: boolean | null;
}): { integrityClass: "AUTO" | "CONFLICT"; reason: "AUTO_CLOSE_ABANDONMENT" | "EXIT_DECISION_EXPIRED" } {
  if (opts.exitDecisionExpiry === "AUTO_IF_CONFIRMED_OUTSIDE" && opts.confirmedOutside && opts.firstExitReliable) {
    return { integrityClass: "AUTO", reason: "AUTO_CLOSE_ABANDONMENT" };
  }
  return { integrityClass: "CONFLICT", reason: "EXIT_DECISION_EXPIRED" };
}
