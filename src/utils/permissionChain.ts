import { MAX_PERMISSION_PROMPTS } from "../config/provisional";
import type { PermissionKey, PermissionState } from "../core/contracts";

/**
 * Cadena de tarjetas de permiso. "unknown" es "aún no hay respuesta".
 * Si la petición anterior ya terminó y el SO sigue en unknown (falló),
 * la siguiente no se queda apagada para siempre.
 * previous === null es la primera tarjeta.
 */
export function permissionCardEnabled(previous: PermissionState | null, previousAttempted: boolean, busy: boolean): boolean {
  if (busy) return false;
  if (previous === null || previous !== "unknown") return true;
  return previousAttempted;
}

/**
 * DT-01: devuelve false cuando el permiso ya está concedido, bloqueado por el SO
 * o alcanzó MAX_PERMISSION_PROMPTS intentos en este dispositivo.
 */
export function canPromptPermission(
  key: PermissionKey,
  status: PermissionState,
  counts?: Partial<Record<PermissionKey, number>>,
): boolean {
  if (status === "granted" || status === "blocked") return false;
  return (counts?.[key] ?? 0) < MAX_PERMISSION_PROMPTS;
}
