import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from "../config/provisional";

/** PIN de administración: longitud entre PIN_MIN_LENGTH y PIN_MAX_LENGTH dígitos. */
export function isAdminPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin);
}

/** Detecta secuencias triviales (todos iguales o consecutivos) para advertir en UI. */
export function isWeakAdminPin(pin: string): boolean {
  if (!isAdminPin(pin)) return false;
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
