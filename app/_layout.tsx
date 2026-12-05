/**
 * app/_layout.tsx — Layout raíz (Producto §3.1).
 * Carga Inter, envuelve ThemeContext y ToastContext, llama boot() de
 * src/core/boot.ts y registra las tareas de TaskOrchestrator en el ámbito
 * global del bundle. El entry index.js carga la definición headless antes
 * de React; aquí se reafirma (idempotente) por el camino que sí puede
 * importar app/. No pinta UI de negocio: la decisión de grupo visible
 * ((boot) / (onboarding) / (tabs)) la toma el gate app/index.tsx.
 */
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import { ThemeProvider, useTheme } from "../src/context/ThemeContext";
import { ToastProvider } from "../src/context/ToastContext";
import { FeedbackBridge } from "../src/components/feedback/FeedbackBridge";
import { ErrorBoundary } from "../src/components/feedback/ErrorBoundary";
import { boot, ensureRuntimeReady, registerBackgroundTasks } from "../src/core/boot";
import { useWorkTracker } from "../src/core/hooks";
import { selectBootError, selectIsHydrated } from "../src/core/selectors";
import { refreshSystemLanguage, useLanguage } from "../src/i18n";
import { RootStack } from "../src/navigation/RootStack";

// TaskManager.defineTask debe ejecutarse al evaluar el bundle, antes del primer render
// (también cuando el SO despierta la app en segundo plano sin UI).
registerBackgroundTasks();

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Si Inter no carga en este plazo se pinta con la fuente del sistema (nunca pantalla en blanco). */
const FONT_LOAD_TIMEOUT_MS = 3000;
/** Si la hidratación supera este plazo, se suelta el splash para mostrar `(boot)/hydrating`. */
const HYDRATE_SPLASH_TIMEOUT_MS = 4000;

/**
 * Interior ya dentro de ThemeProvider: aquí sí se puede usar useTheme()
 * para el fondo del root y del Stack. El componente exterior monta el
 * proveedor, así que no puede consumirlo él mismo.
 */
function RootShell() {
  const { colors, scheme } = useTheme();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === "light" ? "dark" : "light"} />
      <FeedbackBridge />
      <ErrorBoundary>
        <RootStack backgroundColor={colors.background} />
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  useLanguage();
  const { state } = useWorkTracker();
  const hydrated = selectIsHydrated(state);
  const bootError = selectBootError(state);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  // No se pinta copy hasta que el perfil (o el idioma del teléfono, si aún
  // no hay perfil) está aplicado. Así no hay un fotograma en español que
  // salta a inglés cuando arranca boot().
  const [langReady, setLangReady] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        await ensureRuntimeReady();
      } catch {
        /* boot() publica el fallo; no dejamos el splash colgado. */
      }
      if (live) setLangReady(true);
      void boot();
    })();
    return () => {
      live = false;
    };
  }, []);

  const [fontTimeout, setFontTimeout] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setFontTimeout(true), FONT_LOAD_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, []);
  const fontsSettled = fontsLoaded || !!fontError || fontTimeout;

  const [hydrateTimeout, setHydrateTimeout] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setHydrateTimeout(true), HYDRATE_SPLASH_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, []);
  const bootSettled = hydrated || bootError != null || hydrateTimeout;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") refreshSystemLanguage();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (fontsSettled && langReady && bootSettled) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsSettled, langReady, bootSettled]);

  if (!fontsSettled || !langReady || !bootSettled) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <RootShell />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
