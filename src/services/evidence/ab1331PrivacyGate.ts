/**
 * Compuerta de privacidad AB 1331 (California, off-duty telemetry suspension).
 * ============================================================================
 * Impide capturar o exportar coordenadas GPS (lat/lon) cuando la jornada está
 * en PAUSADA (almuerzo/descanso/pausa), CERRADA o NO_INICIADA.
 */
import type { PrivacyGateState, SessionRecordStatus, SessionState, SpatialFact } from "../../core/contracts";

export const OFF_DUTY_SESSION_STATES: ReadonlySet<SessionState | SessionRecordStatus> = new Set([
  "PAUSADA",
  "CERRADA",
  "NO_INICIADA",
]);

export function isOffDutyStatus(status: SessionState | SessionRecordStatus | null | undefined): boolean {
  if (!status) return true;
  return OFF_DUTY_SESSION_STATES.has(status);
}

export function privacyGateStateForStatus(
  status: SessionState | SessionRecordStatus | null | undefined,
): PrivacyGateState {
  return isOffDutyStatus(status) ? "AB1331_OFF_DUTY_TELEMETRY_SUSPENDED" : "AB1331_ON_DUTY_ACTIVE";
}

export function sanitizeSpatialFactForAb1331<T extends SpatialFact>(
  fact: T,
  status: SessionState | SessionRecordStatus | null | undefined,
): T & { privacyGateState: PrivacyGateState } {
  const gateState = privacyGateStateForStatus(status);
  if (gateState === "AB1331_OFF_DUTY_TELEMETRY_SUSPENDED") {
    return {
      ...fact,
      lat: null,
      lon: null,
      privacyGateState: gateState,
    };
  }
  return {
    ...fact,
    privacyGateState: gateState,
  };
}
