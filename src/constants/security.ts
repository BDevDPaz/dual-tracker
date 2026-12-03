/**
 * Parámetros del PIN. Los números viven en src/config/provisional.ts
 * (docs/VALORES_PROVISIONALES.md). Aquí solo se reexportan para el código
 * que ya importaba este módulo.
 */
export {
  ADMIN_UNLOCK_TTL_MS,
  PIN_ATTEMPT_DELAY_MS,
  PIN_HASH_ITERATIONS,
  PIN_LOCKOUT_STEPS,
  PIN_MIN_LENGTH,
} from "../config/provisional";

/** Detecta secuencias triviales (todos iguales o consecutivos) para advertir en UI. */
export function isWeakAdminPin(pin: string): boolean {
  if (!/^\d{4,8}$/.test(pin)) return false;
  if (/^(\d)\1+$/.test(pin)) return true;
  let asc = true;
  let desc = true;
  for (let i = 1; i < pin.length; i++) {
    const prev = pin.charCodeAt(i - 1);
    const curr = pin.charCodeAt(i);
    if (curr !== prev + 1) asc = false;
    if (curr !== prev - 1) desc = false;
  }
  return asc || desc;
}
