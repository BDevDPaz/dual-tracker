/**
 * Ruta del gate de arranque. Un CONFLICT sin resolver va antes de Hoy (T30).
 * El banner de Hoy queda para «Más tarde»; el siguiente arranque en frío vuelve aquí.
 */
import type { OnboardingStep } from "./contracts";

export type GateHref =
  | "/(boot)/hydrating"
  | "/(onboarding)/welcome"
  | "/(onboarding)/disclosure"
  | "/(onboarding)/permissions"
  | "/(onboarding)/profile"
  | "/(onboarding)/ready"
  | "/system/conflict"
  | "/(tabs)";

/**
 * Rutas base operativas (sistema / detalle de conflicto): requieren alta
 * completada y aviso vigente aceptado.
 */
export function canEnterApp(input: { needsOnboarding: boolean; needsDisclaimer: boolean }): boolean {
  return !input.needsOnboarding && !input.needsDisclaimer;
}

/**
 * Rutas operativas principales (tabs, sitios, reportes): además exigen que no
 * haya CONFLICT pendiente, salvo que la persona haya elegido «Más tarde» en
 * esta sesión.
 */
export function canNavigateOperative(input: {
  needsOnboarding: boolean;
  needsDisclaimer: boolean;
  hasConflict: boolean;
  conflictDeferred?: boolean;
}): boolean {
  return canEnterApp(input) && (!input.hasConflict || input.conflictDeferred === true);
}

export function initialHref(input: {
  hydrated: boolean;
  bootError?: string | null;
  needsOnboarding: boolean;
  needsDisclaimer: boolean;
  hasConflict: boolean;
  /** H-1: marcador guardado del alta (DevicePreferences.onboardingStep). */
  onboardingStep?: OnboardingStep | null;
}): GateHref {
  if (!input.hydrated || input.bootError != null) return "/(boot)/hydrating";
  if (input.needsOnboarding) {
    // H-1: se reanuda en el paso guardado, nunca saltándose el aviso: sin el
    // vigente aceptado, un alta empezada vuelve al aviso y una sin empezar a la
    // bienvenida. Las rutas del alta están fuera de Stack.Protected.
    const step = input.onboardingStep ?? null;
    if (step === null) return "/(onboarding)/welcome";
    if (input.needsDisclaimer) return "/(onboarding)/disclosure";
    return `/(onboarding)/${step}`;
  }
  if (input.needsDisclaimer) return "/(onboarding)/disclosure";
  if (input.hasConflict) return "/system/conflict";
  return "/(tabs)";
}
