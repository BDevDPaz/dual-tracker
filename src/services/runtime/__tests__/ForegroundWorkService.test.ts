/** T5 — ForegroundWork: política start/stop por estado (no el servicio Android real). */
import { Platform } from "react-native";
import { BREADCRUMB_TASK_NAME } from "../../../constants/geolocation";
import { setLanguage, t } from "../../../i18n";
import { ForegroundWorkService } from "../monitoring/ForegroundWorkService";
import { LocationMock } from "../../../../test/runtimeHarness";
import { mustDispatch, seedWorld, startAndArrive } from "../../../../test/helpers";
import { HOUR, MIN } from "../../../../test/fixtures/session.fixture";
import { time } from "../../../../test/time";

function fgsBody(): string {
  const opts = LocationMock.__state.locationUpdates.get(BREADCRUMB_TASK_NAME) as {
    foregroundService?: { notificationBody?: string };
  };
  return opts?.foregroundService?.notificationBody ?? "";
}

describe("ForegroundWorkService", () => {
  const originalOs = Platform.OS;
  beforeEach(() => {
    Object.defineProperty(Platform, "OS", { value: "android", configurable: true });
  });
  afterEach(async () => {
    await ForegroundWorkService.stop();
    Object.defineProperty(Platform, "OS", { value: originalOs, configurable: true });
  });

  test("shouldRun: jornada abierta, también en almuerzo", () => {
    expect(["ESPERANDO", "ACTIVA", "PAUSADA", "TRASLADO", "SALIDA"].every((s) => ForegroundWorkService.shouldRun(s as "ACTIVA"))).toBe(true);
    expect(["NO_INICIADA", "CERRADA"].some((s) => ForegroundWorkService.shouldRun(s as "ACTIVA"))).toBe(false);
  });

  test("PAUSADA mantiene el servicio en marcha", async () => {
    expect(await ForegroundWorkService.sync("ACTIVA", "BREADCRUMB")).toMatchObject({ status: "running" });
    expect(await ForegroundWorkService.sync("PAUSADA", "BREADCRUMB")).toMatchObject({ status: "running" });
    expect(await ForegroundWorkService.isRunning()).toBe(true);
    await ForegroundWorkService.stop();
  });

  test("sync arranca en ACTIVA y para en CERRADA", async () => {
    expect(await ForegroundWorkService.sync("ACTIVA", "BREADCRUMB")).toMatchObject({ status: "running" });
    expect(LocationMock.__state.locationUpdates.has(BREADCRUMB_TASK_NAME)).toBe(true);
    expect(await ForegroundWorkService.sync("ACTIVA", "BREADCRUMB")).toMatchObject({ status: "running", reason: "UNCHANGED" });
    expect(await ForegroundWorkService.sync("CERRADA", "BREADCRUMB")).toMatchObject({ status: "stopped", reason: "NOT_REQUIRED" });
    expect(await ForegroundWorkService.isRunning()).toBe(false);
  });

  test("relabel reescribe la notificación del FGS; sin relabel el texto queda", async () => {
    setLanguage("es");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER")).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe(t("notifications.fgsBody", {}, "es"));
    setLanguage("en");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER")).toMatchObject({ status: "running", reason: "UNCHANGED" });
    expect(fgsBody()).toBe(t("notifications.fgsBody", {}, "es"));
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { relabel: true })).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Shift in progress · we record your location until you end it");
    await ForegroundWorkService.stop();
    setLanguage("es");
  });

  test("N02: pausa y GPS apagado cambian el texto; el seguimiento normal conserva el de la jornada", async () => {
    setLanguage("es");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER")).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Jornada en curso · registramos tu ubicación hasta que termines");
    expect(await ForegroundWorkService.sync("PAUSADA", "PERIMETER")).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Pausado");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { notice: { site: "Sitio A", gps: "off", monitoring: "MONITORING" } })).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Sin GPS");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { notice: { site: "Sitio A", gps: "ok", monitoring: "MONITORING" } })).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Te estoy siguiendo");
    setLanguage("en");
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER", { notice: { site: "Sitio A", gps: "ok", monitoring: "MONITORING" }, relabel: true })).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("Following you");
  });

  test("N02: el almuerzo y el descanso pagado no comparten el mismo texto", async () => {
    setLanguage("es");
    const { siteA } = await seedWorld();
    await startAndArrive(siteA);
    time.travel(HOUR);
    await mustDispatch({ type: "LUNCH_START", kind: "LUNCH" });
    expect(await ForegroundWorkService.sync("PAUSADA", "PERIMETER")).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("En almuerzo");
    time.travel(10 * MIN);
    await mustDispatch({ type: "RESUME" });
    time.travel(HOUR);
    await mustDispatch({ type: "LUNCH_START", kind: "REST" });
    expect(await ForegroundWorkService.sync("PAUSADA", "PERIMETER")).toMatchObject({ status: "running" });
    expect(fgsBody()).toBe("En descanso");
  });

  test("en iOS arranca con deferred updates y sin foregroundService", async () => {
    Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
    expect(await ForegroundWorkService.sync("ACTIVA", "PERIMETER")).toMatchObject({ status: "running" });
    const opts = LocationMock.__state.locationUpdates.get(BREADCRUMB_TASK_NAME) as {
      deferredUpdatesInterval?: number;
      deferredUpdatesDistance?: number;
      foregroundService?: unknown;
    };
    expect(opts.deferredUpdatesInterval).toBeGreaterThan(0);
    expect(opts.deferredUpdatesDistance).toBeGreaterThan(0);
    expect(opts.foregroundService).toBeUndefined();
  });

  test("sin permiso de background no arranca (y no crashea)", async () => {
    LocationMock.__setPermissions({ background: "denied" });
    expect(await ForegroundWorkService.sync("TRASLADO", "PERIMETER")).toMatchObject({ status: "stopped", reason: "BACKGROUND_DENIED" });
    expect(LocationMock.__state.locationUpdates.size).toBe(0);
  });

  test("llamadas concurrentes a sync se serializan y solo arrancan FGS una vez", async () => {
    const Location = require("expo-location") as typeof import("expo-location");
    const spy = jest.spyOn(Location, "startLocationUpdatesAsync");
    try {
      const results = await Promise.all([
        ForegroundWorkService.sync("ACTIVA", "BREADCRUMB"),
        ForegroundWorkService.sync("ACTIVA", "BREADCRUMB"),
        ForegroundWorkService.sync("ACTIVA", "BREADCRUMB"),
      ]);
      expect(results[0]).toMatchObject({ status: "running", reason: "STARTED" });
      expect(results[1]).toMatchObject({ status: "running", reason: "UNCHANGED" });
      expect(results[2]).toMatchObject({ status: "running", reason: "UNCHANGED" });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});
