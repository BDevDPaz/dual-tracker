import { MAX_PERMISSION_PROMPTS } from "../config/provisional";
import type { PermissionKey, PermissionState } from "../core/contracts";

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
