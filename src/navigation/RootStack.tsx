/**
 * Pila raíz de rutas (app/_layout.tsx). H-13: el gate (app/index.tsx) solo
 * decide en «/»; un deep link (dualtracker://history, /session/1…) entraba
 * directo. Las rutas operativas quedan en `Stack.Protected`:
 * - `operable`: alta completada + aviso vigente aceptado (permite `/system` y
 *   `/session` para inspeccionar/resolver un conflicto).
 * - `operativeUnlocked`: además sin CONFLICT pendiente (salvo «Más tarde» en
 *   esta sesión), protegiendo `(tabs)`, `sites` y `report`.
 */
import { Stack } from "expo-router";
import { useConflictDeferred } from "../core/conflictDefer";
import { useWorkTracker } from "../core/hooks";
import { canEnterApp, canNavigateOperative } from "../core/initialRoute";
import { selectHasConflict, selectNeedsDisclaimer, selectNeedsOnboarding } from "../core/selectors";

export function RootStack({ backgroundColor }: { backgroundColor?: string }) {
  const { state } = useWorkTracker();
  const needsOnboarding = selectNeedsOnboarding(state);
  const needsDisclaimer = selectNeedsDisclaimer(state);
  const hasConflict = selectHasConflict(state);
  const conflictDeferred = useConflictDeferred();
  const operable = canEnterApp({ needsOnboarding, needsDisclaimer });
  const operativeUnlocked = canNavigateOperative({ needsOnboarding, needsDisclaimer, hasConflict, conflictDeferred });
  return (
    <Stack screenOptions={{ headerShown: false, freezeOnBlur: false, contentStyle: backgroundColor ? { backgroundColor } : undefined }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(boot)" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(onboarding)" options={{ gestureEnabled: false }} />
      <Stack.Protected guard={operativeUnlocked}>
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        <Stack.Screen name="sites" />
        <Stack.Screen name="report" />
      </Stack.Protected>
      <Stack.Protected guard={operable}>
        <Stack.Screen name="session" />
        <Stack.Screen name="system" options={{ presentation: "modal" }} />
      </Stack.Protected>
      <Stack.Screen name="legal" />
      <Stack.Screen name="support" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
