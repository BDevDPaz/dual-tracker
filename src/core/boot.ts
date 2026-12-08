/**
 * boot — arranque de Dual Tracker (Producto §3 root _layout; Técnica §5.7 y §10)
 * ============================================================================
 * Portado de bootApplication (código heredado, src/core/boot.ts) con el nuevo orden:
 *  1. ensureRuntimeReady(): SQLite (WAL, esquema, migraciones), FieldCrypto y
 *     cableado de puertos Dominio → Runtime. También lo usan las tareas
 *     headless cuando el SO despierta la app sin UI.
 *  2. Settings + idioma.
 *  3. Snapshot de SQLite → store (rehidratación). Si había jornada abierta y
 *     el heartbeat está roto, se anota OS_KILL en el ledger SIN duplicar la
 *     sesión (criterio de aceptación §10).
 *  4. Notificaciones (acciones reentran como intenciones), salud real,
 *     worker de fondo, chequeos de arranque, re-sincronización de runtime.
 */
import type { SessionRecord } from "./contracts";
import { OPEN_SESSION_STATES } from "./contracts";
import { Store, StoreActions } from "./store";
import { setLanguage, setLanguagePreference, t } from "../i18n";
import { bootstrapLocaleTag, resolveLanguagePreference, type LanguagePreference } from "../i18n/locale";
import { serializeError } from "../utils/serializeError";
import { FeedbackService } from "../services/application/FeedbackService";
import { refreshMirror } from "../services/application/refreshMirror";
import { refreshFieldCryptoHealth } from "../services/application/useCases/fieldCryptoHealth";
import { checkLedgerIntegrity } from "../services/application/useCases/ledgerIntegrity";
import { SessionEngineService } from "../services/domain/SessionEngineService";
import { SiteRegistryService } from "../services/domain/SiteRegistryService";
import { monitoredSiteId } from "../services/domain/siteVisits";
import { degradeOpenSessionIfBlocked, observeClock } from "../services/evidence/clockSample";
import { TimeAuthorityService } from "../services/evidence/TimeAuthorityService";
import { TraceRecorderService } from "../services/evidence/TraceRecorderService";
import { FieldCryptoService } from "../services/persistence/FieldCryptoService";
import { IntegrityLedgerService } from "../services/domain/IntegrityLedgerService";
import { bootFieldCrypto } from "../services/persistence/cryptoMigrations";
import { LoggingService } from "../services/persistence/LoggingService";
import { PersistenceService, setQuarantineAppender } from "../services/persistence/PersistenceService";
import { SettingsService } from "../services/persistence/SettingsService";
import { KV_KEYS } from "../services/persistence/schema";
import { noteBootResume } from "../services/runtime/recovery/bootResume";
import { ForegroundWorkService } from "../services/runtime/monitoring/ForegroundWorkService";
import { buildForegroundNotice } from "../services/runtime/health/monitoringSnapshot";
import { GeofenceRuntimeService } from "../services/runtime/monitoring/GeofenceRuntimeService";
import { reverseGeocodePoint } from "../services/runtime/monitoring/reverseGeocode";
import { NotificationService } from "../services/runtime/monitoring/NotificationService";
import { PermissionsHealthService } from "../services/runtime/health/PermissionsHealthService";
import { SecurityService } from "../services/runtime/security/SecurityService";
import { reviewAbandonedSession } from "../services/runtime/recovery/orphanSession";
import { HEARTBEAT_GAP_MS, TaskOrchestratorService } from "../services/runtime/monitoring/TaskOrchestratorService";
import { RuntimeSupervisor } from "../services/runtime/supervisor/RuntimeSupervisor";
import { setComponentPorts } from "./componentPorts";
import { PayrollEngineService } from "../services/domain/PayrollEngineService";
import { markCriticalFeedbackShown } from "../services/runtime/monitoring/criticalNotices";

let runtimeReady: Promise<void> | null = null;
let bootPromise: Promise<void> | null = null;

/** Efectos de la máquina → Runtime (geocerca, FGS, rastro, temporizador de salida). */
async function syncRuntimeFor(session: SessionRecord, geofenceSiteId: number | null): Promise<void> {
  const settings = await SettingsService.load();
  if (session.domainStatus === "CERRADA") {
    await GeofenceRuntimeService.stopMonitoring();
    await ForegroundWorkService.stop();
  } else {
    const notice = await buildForegroundNotice(session).catch(() => null);
    await ForegroundWorkService.sync(session.domainStatus, settings.company.traceMode, notice ? { notice } : undefined);
    StoreActions.healthUpdated({
      isMonitoring: await GeofenceRuntimeService.isMonitoring(),
      foregroundService: (await ForegroundWorkService.isRunning()) ? "running" : "stopped",
    });
    if (session.domainStatus === "TRASLADO") await NotificationService.notifyTransit(session.id).catch(() => {});
    else await NotificationService.dismissTransit(session.id).catch(() => {});
    if (geofenceSiteId !== null) await GeofenceRuntimeService.startMonitoring(session.id, geofenceSiteId);
  }
  StoreActions.healthUpdated({
    isMonitoring: await GeofenceRuntimeService.isMonitoring(),
    foregroundService: (await ForegroundWorkService.isRunning()) ? "running" : "stopped",
  });
}

function wirePorts(): void {
  setComponentPorts({
    futureCeiling: () => TimeAuthorityService.futureCeiling(),
    previewSession: (session, rates, company, nowMs) => PayrollEngineService.previewSession(session, rates, company, nowMs),
    logComponentError: (message, detail) => LoggingService.log("ROJO", "UI", "ERROR", message, detail),
    markCriticalFeedbackShown: (code, sessionId, acknowledged) =>
      markCriticalFeedbackShown(code as Parameters<typeof markCriticalFeedbackShown>[0], sessionId, acknowledged),
  });
  SessionEngineService.setRuntimePorts({
    syncRuntime: (effect, session) => syncRuntimeFor(session, effect.geofenceSiteId),
    scheduleExitDecision: (id, firstExit, windowMs) => TaskOrchestratorService.scheduleExitDecision(id, firstExit, windowMs),
    cancelExitDecision: (id) => TaskOrchestratorService.cancelExitDecision(id),
    onResumed: () => GeofenceRuntimeService.sampleExitAfterResume(),
    notifyIntegrity: async (id) => {
      await NotificationService.notifyIntegrity(id);
    },
  });
  TraceRecorderService.setSink((fact) => SessionEngineService.recordSpatialFact(fact));
  // spec v1.3 §13: el ledger recibe el digester de notas (HMAC con clave HKDF de la MK).
  IntegrityLedgerService.setNoteDigester((note) => FieldCryptoService.noteDigest(note));
  // §12: el motor rechaza notas sobre sesiones cerradas si el cifrado no está disponible.
  SessionEngineService.setCryptoAvailability(async () => {
    await FieldCryptoService.ensureMasterKey();
    return FieldCryptoService.status() !== "UNAVAILABLE";
  });
  SiteRegistryService.setGeocoder((address) => GeofenceRuntimeService.geocodeAddress(address));
  SiteRegistryService.setReverseGeocoder((lat, lon) => reverseGeocodePoint(lat, lon));
  PermissionsHealthService.setOnBackgroundRevoked(async () => {
    const r = await SessionEngineService.dispatch({ type: "INTEGRITY_DEGRADE", cause: "BACKGROUND_PERMISSION_MISSING" }, "SYSTEM");
    if (r.ok) {
      await NotificationService.notifyImmediate(t("notifications.permissionLostTitle"), t("notifications.permissionLostBody"));
    }
  });
}

/**
 * Fija el idioma antes de que una tarea headless traduzca notificaciones.
 * El perfil guardado gana; si no hay perfil, el idioma del dispositivo.
 */
/**
 * Lee el idioma guardado y lo publica antes de pintar. Se puede llamar otra
 * vez (el arranque en frío lo hace dentro de ensureRuntimeReady). No usa la
 * caché de ensureRuntimeReady: siempre relee el perfil.
 */
export async function applyPersistedLanguage(): Promise<void> {
  let pref: LanguagePreference = "system";
  try {
    const profile = await PersistenceService.getKv<{ language?: unknown; languagePreference?: unknown }>(KV_KEYS.PROFILE);
    if (profile?.languagePreference === "system" || profile?.languagePreference === "es" || profile?.languagePreference === "en") {
      pref = profile.languagePreference;
    } else if (profile?.language === "es" || profile?.language === "en") {
      pref = profile.language;
    }
  } catch {
    pref = "system";
  }
  setLanguagePreference(pref);
  setLanguage(resolveLanguagePreference(pref, bootstrapLocaleTag()));
}

/** Mínimo imprescindible para UI y tareas headless. Idempotente. */
export function ensureRuntimeReady(): Promise<void> {
  // Síncrono, antes del primer await y de cualquier getSession de la tarea
  // que acaba de despertar este bundle. El require diferido al libro cerraba
  // el ciclo PersistenceService ↔ IntegrityLedgerService.
  setQuarantineAppender((draft, db) => IntegrityLedgerService.append(draft, db));
  if (!runtimeReady) {
    runtimeReady = (async () => {
      // Orden de arranque (spec FieldCrypto v1.3 §11):
      // 1. Base + migraciones sin clave (v2 date_string, v3 DDL, pausas antiguas).
      await PersistenceService.init();
      // 2-5. Clave maestra (alias, estado), pérdida de clave, paso de datos con
      //      clave y barrido único de hasta 500 filas. Nunca lanza.
      await bootFieldCrypto();
      // Verificación incremental del ledger (spec v1.3 §5.5 / §11 paso 6).
      await checkLedgerIntegrity("INCREMENTAL").catch((e) =>
        LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Verificación del ledger falló", serializeError(e)),
      );
      wirePorts();
      // §11 paso 7: reflejo del estado del cifrado antes de hidratar.
      //   Si la jornada abierta tiene datos de un kid perdido → INTEGRITY_DEGRADE (§14).
      await refreshFieldCryptoHealth().catch((e) => {
        LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Salud del cifrado no disponible", serializeError(e));
        StoreActions.cryptoHealth({ ...Store.getState().health.fieldCrypto, status: FieldCryptoService.status() });
      });
      // Antes de cualquier notificación de una tarea headless (el JS arranca
      // en "es" de módulo solo un instante; aquí ya hay perfil o locale).
      await applyPersistedLanguage();
    })().catch((e) => {
      runtimeReady = null;
      throw e;
    });
  }
  return runtimeReady;
}

async function onForeground(): Promise<void> {
  // Primero el reflejo: una tarea headless pudo cerrar la jornada o anotar
  // un EXIT mientras la UI estaba suspendida. Si no, la deriva de reloj
  // actuaría sobre una sesión que ya no está abierta.
  await refreshMirror({ force: true }).catch(() => {});
  await observeClock("FOREGROUND").catch(() => {});
  const drift = TimeAuthorityService.isDriftExceeded();
  if (drift && Store.getState().sessions.activeSessionId !== null) {
    await SessionEngineService.dispatch({ type: "INTEGRITY_DEGRADE", cause: "CLOCK_DRIFT" }, "SYSTEM");
  }
  TimeAuthorityService.reanchor();
  await PermissionsHealthService.refresh().catch(() => {});
  await degradeOpenSessionIfBlocked(await PersistenceService.getOpenSession()).catch(() => {});
  // Samsung puede soltar el registro al volver a primer plano. Si la firma no
  // cambió no se para y se vuelve a crear (eso disparaba ENTER+EXIT seguidos).
  const open = await PersistenceService.getOpenSession();
  if (open) {
    const siteId = monitoredSiteId(open);
    if (siteId !== null) await GeofenceRuntimeService.startMonitoring(open.id, siteId).catch(() => {});
  }
  await GeofenceRuntimeService.checkPendingExit().catch(() => {});
}

/** Arranque completo (lo llama app/_layout.tsx). Idempotente. */
export function boot(): Promise<void> {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    try {
      StoreActions.bootStarted();
      await ensureRuntimeReady();
      TimeAuthorityService.reanchor();
      const settings = await SettingsService.load();
      setLanguagePreference(settings.profile.languagePreference ?? settings.profile.language);
      setLanguage(settings.profile.language);

      const snapshot = await PersistenceService.loadSnapshot();
      const open = snapshot.sessions.find((s) => !s.bookkeeping.isDeleted && OPEN_SESSION_STATES.includes(s.domainStatus)) ?? null;
      const lastHb = await TaskOrchestratorService.lastHeartbeat();
      const now = TimeAuthorityService.now();
      // Heurística: con jornada abierta, un hueco de heartbeat > HEARTBEAT_GAP_MS
      // se trata como muerte del proceso. TODO: distinguir cierre voluntario.
      const osKill = !!open && lastHb !== null && now - lastHb > HEARTBEAT_GAP_MS;
      if (open && osKill && lastHb !== null) await SessionEngineService.recordOsKill(open, lastHb);

      StoreActions.hydrated({
        sessions: snapshot.sessions,
        sites: snapshot.sites,
        packs: snapshot.packs,
        sharedPackIds: await IntegrityLedgerService.sharedPackIds().catch(() => []),
        settings,
        osKillDetected: osKill,
        hasPin: await SecurityService.hasPin(),
        pinOrigin: await SecurityService.pinOrigin(),
        nowMs: now,
      });
      if (osKill) FeedbackService.emit("OS_KILL_RECOVERED");
      if (open?.domainStatus === "SALIDA") {
        await PersistenceService.deleteKv(KV_KEYS.EXIT_DECISION).catch(() => {});
        await PersistenceService.setKv(KV_KEYS.EXIT_REOPEN, open.id);
        StoreActions.uiRequest({ openExitModal: true, exitReopened: true });
      }
      const autoCloseBanner = await PersistenceService.getKv<string>(KV_KEYS.AUTO_CLOSE_BANNER).catch(() => null);
      if (typeof autoCloseBanner === "string" && autoCloseBanner) StoreActions.uiRequest({ autoCloseBanner });
      const transferSuggestion = await PersistenceService.getKv<{
        sessionId: number;
        toSiteId: number;
        toSiteAlias: string;
        detectedAtMs: number;
        dismissedAtMs?: number | null;
      }>(KV_KEYS.TRANSFER_SUGGESTION).catch(() => null);
      if (
        transferSuggestion &&
        open &&
        transferSuggestion.sessionId === open.id &&
        !transferSuggestion.dismissedAtMs &&
        (open.domainStatus === "ACTIVA" || open.domainStatus === "SALIDA") &&
        transferSuggestion.toSiteId !== open.siteId
      ) {
        StoreActions.uiRequest({
          transferSuggestion: {
            sessionId: transferSuggestion.sessionId,
            toSiteId: transferSuggestion.toSiteId,
            toSiteAlias: transferSuggestion.toSiteAlias,
            detectedAtMs: transferSuggestion.detectedAtMs,
          },
        });
      }

      const supervision = await RuntimeSupervisor.run("boot", {
        runRecovery: async () => {
          // El hueco se mide antes de renovar el heartbeat. Si no hay fix dentro, Revisar.
          if (open) await reviewAbandonedSession(open).catch(() => {});
          await noteBootResume("boot").catch(() => {});
          await TaskOrchestratorService.heartbeat().catch(() => {});
          await NotificationService.init({
            intent: async (intent, sessionId) => {
              const current = Store.getState().sessions.activeSessionId;
              // Payload validado: una acción de una sesión ya cerrada no actúa sobre otra.
              // ACK_DAY_SUMMARY nombra la jornada cerrada: ya no es la abierta.
              if (intent.type !== "ACK_DAY_SUMMARY" && sessionId !== null && current !== sessionId) {
                LoggingService.log("AMARILLO", "NOTIFICACION", "WARN", "Acción de notificación obsoleta ignorada", { sessionId, current });
                return;
              }
              const r = await SessionEngineService.dispatch(intent, "NOTIFICATION");
              if (!r.ok) FeedbackService.rejected(String(r.code));
            },
            ui: (req) => StoreActions.uiRequest(req),
          });
          return {
            found: open ? ["open_session"] : [],
            fixed: ["heartbeat", "notifications_ready"],
          };
        },
        runReconciliation: async () => {
          await PermissionsHealthService.refresh().catch(() => {});
          await TaskOrchestratorService.registerBackgroundWorker();
          await TaskOrchestratorService.runBootChecks().catch((e) =>
            LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Chequeos de arranque fallaron", serializeError(e)),
          );
          // Tras reinicio del SO la geocerca/FGS pueden haberse perdido: re-sincronizar.
          const stillOpen = await PersistenceService.getOpenSession();
          if (stillOpen) {
            await syncRuntimeFor(stillOpen, monitoredSiteId(stillOpen)).catch(() => {});
          }
          return {
            found: stillOpen ? ["open_session"] : [],
            fixed: stillOpen ? ["background_worker", "runtime_synced"] : ["background_worker"],
          };
        },
        runHealthChecks: async () => {
          await PermissionsHealthService.refresh().catch(() => {});
          await observeClock("FOREGROUND").catch(() => {});
          await degradeOpenSessionIfBlocked(await PersistenceService.getOpenSession()).catch(() => {});
          return { fixed: ["permissions_health", "clock_observed"] };
        },
        resumeMonitoring: async () => {
          TaskOrchestratorService.startForegroundLoop(() => {
            onForeground().catch(() => {});
          });
          return { fixed: ["foreground_loop_started"] };
        },
      });
      if (!supervision.ok && supervision.firstError !== undefined) {
        throw supervision.firstError;
      }
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Fallo crítico durante el arranque", serializeError(error));
      StoreActions.bootFailed(serializeError(error));
      bootPromise = null;
    }
  })();
  return bootPromise;
}

/**
 * Registro de tareas de fondo (TaskManager.defineTask) — debe llamarse en el
 * ámbito global del bundle desde app/_layout.tsx. Se expone aquí para que
 * app/ no importe src/services/* directamente (Producto §1).
 */
export function registerBackgroundTasks(): void {
  TaskOrchestratorService.defineTasks(ensureRuntimeReady);
}
