/**
 * Estado de UI por sesión de arranque para el aplazamiento «Más tarde» de
 * `/system/conflict`. No se persiste: en el siguiente arranque en frío vuelve a
 * `false` para exigir la resolución antes de entrar a las pestañas operativas.
 */
import { useSyncExternalStore } from "react";

let deferred = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) l();
}

export function deferConflictForSession(): void {
  if (deferred) return;
  deferred = true;
  notify();
}

export function resetConflictDefer(): void {
  if (!deferred) return;
  deferred = false;
  notify();
}

export function isConflictDeferred(): boolean {
  return deferred;
}

export function subscribeConflictDefer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useConflictDeferred(): boolean {
  return useSyncExternalStore(subscribeConflictDefer, isConflictDeferred, () => false);
}
