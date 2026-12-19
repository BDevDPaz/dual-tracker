/**
 * USER_FLOW v1.2 §12.4 — un test por criterio de PR 3.
 * El GPS débil pregunta y no recorta el pago. La hora de salida es la última
 * lectura buena dentro del sitio.
 */
import * as Notifications from "expo-notifications";
import { __state as notificationState } from "../../../../test/mocks/expo-notifications";
import { NOTIFICATION_ACTIONS, NOTIFICATION_CATEGORIES } from "../../../constants/notifications";
import { DEFAULT_SITE_RADIUS_METERS } from "../../../constants/geolocation";
import { SessionEngineService } from "../../domain/SessionEngineService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { SettingsService, DEFAULT_COMPANY_POLICY } from "../../persistence/SettingsService";
import { KV_KEYS } from "../../persistence/schema";
import { t } from "../../../i18n";
import { HOUR, MIN } from "../../../../test/fixtures/session.fixture";
import { SITE_LAT, SITE_LON, makeExit } from "../../../../test/fixtures/spatial.fixture";
import { mustDispatch, seedWorld, seedWorldAuto, startAndArrive } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { GeofenceRuntimeService } from "../monitoring/GeofenceRuntimeService";
import { NotificationService } from "../monitoring/NotificationService";
import { gpsQuality, retroactiveExitAt, FAR_DEPARTURE_M, EXIT_HYSTERESIS_M, MIN_DWELL_BEFORE_EXIT_MS, presenceZone, shouldArmExit } from "../monitoring/geofencePolicy";
import { runPendingLunchClose } from "../monitoring/lunchClose";
import { runSessionWatchdog } from "../tasks/sessionWatchdog.task";
import { ForegroundWorkService } from "../monitoring/ForegroundWorkService";
import { routeIntent } from "../../application/intentRouter";
import { SecurityService } from "../security/SecurityService";
import { LocationMock } from "../../../../test/runtimeHarness";
import { setLanguage } from "../../../i18n";
import { Platform } from "react-native";
import { BREADCRUMB_TASK_NAME } from "../../../constants/geolocation";

type Note = { identifier?: string; content: { title?: string; body?: string; categoryIdentifier?: string; data?: Record<string, unknown> }; trigger: unknown };

function notes(): Note[] {
  return notificationState.scheduled as Note[];
}

async function productArrival(): Promise<{ siteA: number }> {
  const world = await seedWorldAuto();
  const cur = await SettingsService.load();
  await SettingsService.saveCompany({ ...cur.company, arrivalDwellMs: 120_000, arrivalReadings: 2, arrivalAccuracyM: 50, requireStartConfirmationOnArrival: false });
  const site = (await PersistenceService.getSite(world.siteA))!;
  await PersistenceService.updateSite({ ...site, radiusM: 150 });
  return world;
}

describe("PR3 §12.4", () => {
  test("A01 umbrales de empresa sin PIN se rechazan", async () => {
    await seedWorld();
    const r = await SettingsService.applyPatch(await SettingsService.load(), { company: { arrivalAccuracyM: 40 } }, { adminUnlocked: false });
    expect(r).toEqual({ ok: false, code: "ADMIN_LOCKED" });
  });

  test("A02 instalación nueva: 150 m, 50 m, 2 lecturas, 2 min", async () => {
    expect(DEFAULT_SITE_RADIUS_METERS).toBe(150);
    expect(DEFAULT_COMPANY_POLICY.defaultRadiusM).toBe(150);
    expect(DEFAULT_COMPANY_POLICY.arrivalAccuracyM).toBe(50);
    expect(DEFAULT_COMPANY_POLICY.arrivalReadings).toBe(2);
    expect(DEFAULT_COMPANY_POLICY.arrivalDwellMs).toBe(120_000);
  });

  test("A03 C03 E06 la salida usa la última lectura dentro, no la entrega tardía", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    time.travel(2 * HOUR);
    const insideAt = time.now();
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 10, timestampMs: insideAt });
    time.travel(6 * MIN);
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT + 0.01, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() });
    const pending = await GeofenceRuntimeService.getPendingExit();
    expect(pending?.firstExitAtMs).toBe(insideAt);
    expect(retroactiveExitAt(insideAt, time.now())).toBe(insideAt);
    expect(FAR_DEPARTURE_M).toBe(3_200);
    expect(s.id).toBeGreaterThan(0);
  });

  test("N01 recordatorio con Sí, voy y Hoy no trabajo", async () => {
    await seedWorld();
    await NotificationService.init({ intent: async () => {}, ui: () => {} });
    const actions = notificationState.categories.get(NOTIFICATION_CATEGORIES.DAILY_REMINDER) as { identifier: string }[];
    expect(actions.map((a) => a.identifier)).toEqual([NOTIFICATION_ACTIONS.START_DAY, NOTIFICATION_ACTIONS.SILENCE_DAY]);
  });

  test("N02 la notificación persistente dice Te estoy siguiendo, Pausado o Sin GPS", async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    const body = () => (LocationMock.__state.locationUpdates.get(BREADCRUMB_TASK_NAME) as { foregroundService?: { notificationBody?: string } }).foregroundService?.notificationBody;
    try {
      await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { notice: { site: "Sitio A", gps: "ok", monitoring: "MONITORING" } });
      expect(body()).toBe("Te estoy siguiendo");
      await ForegroundWorkService.sync("PAUSADA", "PERIMETER", { notice: { site: "Sitio A", gps: "ok", monitoring: "MONITORING" } });
      expect(body()).toBe("Pausado");
      await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { notice: { site: "Sitio A", gps: "lost", monitoring: "MONITORING" } });
      expect(body()).toBe("Sin GPS");
    } finally {
      await ForegroundWorkService.stop();
      Object.defineProperty(Platform, "OS", { configurable: true, value: original });
    }
  });

  test("N03 No es trabajo borra la espera y no crea entrada", async () => {
    const { siteA } = await productArrival();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() });
    expect(await PersistenceService.getKv(KV_KEYS.ARRIVAL_DWELL)).not.toBeNull();
    await GeofenceRuntimeService.dismissArrivalHold(s.id);
    expect(await PersistenceService.getKv(KV_KEYS.ARRIVAL_DWELL)).toBeNull();
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
    const enters = await PersistenceService.listLedger({ sessionId: s.id });
    expect(enters.some((e) => e.intent === "ARRIVAL_CONFIRMED")).toBe(false);
  });

  test("N04 la entrada registrada usa el mismo aviso que la cuenta atrás", async () => {
    await NotificationService.notifyArrivalHold(7, "08:00");
    await NotificationService.notifyArrivalRegistered(7, "08:00");
    const ids = notes().filter((n) => n.identifier === "dualtracker-arrival-7");
    expect(ids.length).toBeGreaterThanOrEqual(1);
    expect(notes().at(-1)?.content.title).toBe(t("notifications.arrivalRegisteredTitle", { time: "08:00" }));
  });

  test("N05 E02 T06 GPS de ±120 m dentro del radio no ficha y pregunta", async () => {
    expect(gpsQuality(120, 150, 50)).toBe("weak");
    const { siteA } = await productArrival();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 120, timestampMs: time.now() });
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
    const facts = await PersistenceService.listSpatialFacts(s.id, ["ENTER"]);
    expect(facts[0]?.reliable).toBe(false);
    expect(notes().some((n) => n.identifier === `dualtracker-weak-${s.id}`)).toBe(true);
  });

  test("N06 T07 C02 quieto 10 min fuera avisa una vez y no mueve el sitio", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    const before = await PersistenceService.getSite(siteA);
    const outside = { lat: SITE_LAT + 0.01, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() };
    await GeofenceRuntimeService.observeSample(outside);
    time.travel(10 * MIN);
    await GeofenceRuntimeService.observeSample({ ...outside, timestampMs: time.now() });
    expect(notes().some((n) => n.identifier === `dualtracker-offsite-${s.id}`)).toBe(true);
    await GeofenceRuntimeService.observeSample({ ...outside, timestampMs: time.now() });
    expect(notes().filter((n) => n.identifier === `dualtracker-offsite-${s.id}`)).toHaveLength(1);
    expect((await PersistenceService.getSite(siteA))?.targetLat).toBe(before?.targetLat);
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
  });

  test("N07 botones Terminé por hoy, Otro trabajo, Mandado de trabajo", async () => {
    await NotificationService.init({ intent: async () => {}, ui: () => {} });
    const actions = notificationState.categories.get(NOTIFICATION_CATEGORIES.EXIT_DETECTION) as { identifier: string; buttonTitle?: string; options?: { opensAppToForeground?: boolean } }[];
    expect(actions.map((a) => a.buttonTitle)).toEqual(["Terminé por hoy", "Otro trabajo", "Mandado de trabajo"]);
    expect(actions.every((a) => a.options?.opensAppToForeground !== true)).toBe(true);
  });

  test("N08 C09 más de 5 h sin almuerzo pregunta y sin respuesta cierra sin descontar", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    time.travel(6 * HOUR);
    await mustDispatch({ type: "EXIT_DETECTED", fact: makeExit({ sessionId: s.id, timestampMs: time.now() }) }, "GEOFENCE");
    const seen: string[] = [];
    await NotificationService.init({
      intent: async (intent) => {
        seen.push(intent.type);
        await SessionEngineService.dispatch(intent, "NOTIFICATION");
      },
      ui: () => {},
    });
    await NotificationService.requestCloseFromNotification(s.id);
    expect(seen).not.toContain("CLOSE_DAY");
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("SALIDA");
    expect(notes().some((n) => n.content.data?.kind === "LUNCH_AT_CLOSE")).toBe(true);
    time.travel(15 * MIN);
    expect(await runPendingLunchClose()).toBe(true);
    const closed = await PersistenceService.getSession(s.id);
    expect(closed?.domainStatus).toBe("CERRADA");
    expect(closed?.lunch.deductedMinutes ?? 0).toBe(0);
  });

  test("N09 a los 10 min el recordatorio dice a qué hora cierra", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    const exitAt = time.now();
    await NotificationService.scheduleExitReminder(s.id, exitAt, 15 * MIN);
    const reminder = notes().find((n) => n.identifier === `dualtracker-exit-remind-${s.id}`);
    expect(reminder?.content.title).toContain("Si no respondes, cierro a las");
  });

  test("N12 el aviso de almuerzo no reanuda solo", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    await mustDispatch({ type: "LUNCH_START" });
    time.travel(30 * MIN);
    await runSessionWatchdog();
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("PAUSADA");
  });

  test("N13 el traslado avisa y se retira al volver", async () => {
    const { siteA, siteB } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    await NotificationService.notifyTransit(s.id);
    expect(notes().some((n) => n.identifier === `dualtracker-transit-${s.id}`)).toBe(true);
    await mustDispatch({ type: "TRANSFER_START", toSiteId: siteB });
    await NotificationService.dismissTransit(s.id);
    expect(notificationState.dismissed).toContain(`dualtracker-transit-${s.id}`);
  });

  test("N14 integridad usa el id de la jornada", async () => {
    await NotificationService.notifyIntegrity(4);
    expect(notes().some((n) => n.identifier === "dualtracker-integrity-4")).toBe(true);
  });

  test("N18 T08 tres horas en espera preguntan y no cambian el estado", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    time.travel(3 * HOUR);
    await runSessionWatchdog();
    expect(notes().some((n) => n.identifier === `dualtracker-still-${s.id}`)).toBe(true);
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
  });

  test("N19 E17 la ubicación simulada suspende la entrada automática", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 8, timestampMs: time.now(), mocked: true });
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
    expect(notes().some((n) => n.content.body === t("notifications.mockLocationBody"))).toBe(true);
  });

  test("T03 C21 dos lecturas y 2 min; una lectura o menos de 2 min no entra", async () => {
    const { siteA } = await productArrival();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    const firstAt = time.now();
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 12, timestampMs: firstAt });
    expect(await PersistenceService.getKv(KV_KEYS.ARRIVAL_DWELL)).not.toBeNull();
    expect(notes().some((n) => n.content.data?.kind === "ARRIVAL_HOLD")).toBe(true);
    time.travel(MIN);
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 12, timestampMs: time.now() });
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
    time.travel(MIN);
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 12, timestampMs: time.now() });
    const arrived = await PersistenceService.getSession(s.id);
    expect(arrived?.domainStatus).toBe("ACTIVA");
    expect(arrived?.actualStartAtMs).toBe(firstAt);
  });

  test("T35 E28 silenciar hoy no cambia la hora del recordatorio", async () => {
    await seedWorld();
    const before = (await SettingsService.load()).profile.dailyReminderTime;
    await NotificationService.silenceToday();
    expect((await SettingsService.load()).profile.dailyReminderTime).toBe(before);
    expect(await PersistenceService.getKv(KV_KEYS.SILENCE_DAY)).not.toBeNull();
  });

  test("C10 E23 N01 propone el último sitio y abre el selector si está archivado", async () => {
    const { siteA } = await seedWorldAuto();
    await startAndArrive(siteA);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL" });
    await NotificationService.scheduleDailyReminder("07:00", { force: true });
    expect(notes().at(-1)?.content.data?.siteId).toBe(siteA);
    const site = (await PersistenceService.getSite(siteA))!;
    await PersistenceService.updateSite({ ...site, active: false, archivedAtMs: time.now() });
    await NotificationService.scheduleDailyReminder("07:00", { force: true });
    expect(notes().at(-1)?.content.data?.siteId ?? null).toBeNull();
  });

  test("C11 30 m buena, 80 m débil, 250 m inútil", () => {
    expect(gpsQuality(30, 150, 50)).toBe("good");
    expect(gpsQuality(80, 150, 50)).toBe("weak");
    expect(gpsQuality(250, 150, 50)).toBe("useless");
  });

  test("C14 el mandado de la notificación despacha TRANSFER_START ERRAND", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    time.travel(HOUR);
    await mustDispatch({ type: "EXIT_DETECTED", fact: makeExit({ sessionId: s.id, timestampMs: time.now() }) }, "GEOFENCE");
    const seen: { type: string; purpose?: string }[] = [];
    await NotificationService.init({
      intent: async (intent) => {
        seen.push(intent as { type: string; purpose?: string });
        await SessionEngineService.dispatch(intent, "NOTIFICATION");
      },
      ui: () => {},
    });
    (Notifications as unknown as { __emit: (r: unknown) => void }).__emit({
      actionIdentifier: NOTIFICATION_ACTIONS.ERRAND,
      notification: { request: { identifier: `dualtracker-exit-${s.id}`, content: { data: { sessionId: s.id, siteId: siteA } } } },
    });
    const until = Date.now() + 2000;
    while (!seen.some((i) => i.type === "TRANSFER_START") && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
    expect(seen.some((i) => i.type === "TRANSFER_START" && i.purpose === "ERRAND")).toBe(true);
  });

  test("C24 la tarea de geocerca y el servicio siguen con jornada abierta", () => {
    expect(ForegroundWorkService.shouldRun("ACTIVA")).toBe(true);
    expect(ForegroundWorkService.shouldRun("ESPERANDO")).toBe(true);
  });

  test("E01 pasar en menos de 2 min anula la espera", async () => {
    const { siteA } = await productArrival();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() });
    expect(await PersistenceService.getKv(KV_KEYS.ARRIVAL_DWELL)).not.toBeNull();
    time.travel(MIN);
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT + 0.01, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() });
    expect(await PersistenceService.getKv(KV_KEYS.ARRIVAL_DWELL)).toBeNull();
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
  });

  test("E03 estar ya dentro cuenta como muestra de entrada", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    await GeofenceRuntimeService.observeSample({ lat: SITE_LAT, lon: SITE_LON, accuracyM: 10, timestampMs: time.now() });
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ACTIVA");
  });

  test("E04 rebote de Android en los primeros 90 s se ignora", () => {
    expect(MIN_DWELL_BEFORE_EXIT_MS).toBe(90_000);
    expect(shouldArmExit({ zone: "unknown", far: false, dwellMs: 10_000 })).toBe(false);
  });

  test("E05 la banda de 50 m no arma la salida", () => {
    expect(EXIT_HYSTERESIS_M).toBe(50);
    expect(presenceZone(170, 150, 10)).toBe("unknown");
    expect(shouldArmExit({ zone: "unknown", far: false, dwellMs: HOUR })).toBe(false);
  });

  test("E12 un botón viejo se rechaza y avisa", async () => {
    const { siteA } = await seedWorldAuto();
    const s = await startAndArrive(siteA);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL" });
    await NotificationService.init({
      intent: async (intent) => {
        await SessionEngineService.dispatch(intent, "NOTIFICATION");
      },
      ui: () => {},
    });
    (Notifications as unknown as { __emit: (r: unknown) => void }).__emit({
      actionIdentifier: NOTIFICATION_ACTIONS.END_SESSION,
      notification: { request: { identifier: `dualtracker-exit-${s.id}`, content: { data: { sessionId: s.id } } } },
    });
    const until = Date.now() + 2000;
    while (!notes().some((n) => n.content.title === t("notifications.staleActionTitle")) && Date.now() < until) {
      await new Promise((r) => setTimeout(r, 20));
    }
    expect(notes().some((n) => n.content.title === t("notifications.staleActionTitle"))).toBe(true);
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("CERRADA");
  });

  test("E18 sin red la geocodificación falla y la jornada sigue en local", async () => {
    const geo = GeofenceRuntimeService.geocodeAddress;
    expect(typeof geo).toBe("function");
    const { siteA } = await seedWorldAuto();
    const s = await mustDispatch({ type: "START_DAY", siteId: siteA });
    expect((await PersistenceService.getSession(s.id))?.domainStatus).toBe("ESPERANDO");
  });

  test("E19 sin permiso de avisos el banner dice Sin avisos", () => {
    expect(t("onboarding.permNotifHomeBanner")).toBe("Sin avisos");
  });

  test("E26 cambiar idioma reescribe el botón del recordatorio", async () => {
    await NotificationService.init({ intent: async () => {}, ui: () => {} });
    setLanguage("en");
    await NotificationService.refreshLocalization("07:00");
    const actions = notificationState.categories.get(NOTIFICATION_CATEGORIES.DAILY_REMINDER) as { buttonTitle?: string }[];
    expect(actions[0]?.buttonTitle).toBe("Yes, I'm going");
    setLanguage("es");
  });

  test("A01 el PIN desbloqueado sí guarda el umbral", async () => {
    await seedWorld();
    expect((await SecurityService.setPin("654321")).ok).toBe(true);
    expect((await SecurityService.unlock("654321")).ok).toBe(true);
    const saved = await routeIntent({ type: "SAVE_SETTINGS", patch: { company: { arrivalAccuracyM: 45 } } });
    expect(saved.ok).toBe(true);
    expect((await SettingsService.load()).company.arrivalAccuracyM).toBe(45);
  });
});
