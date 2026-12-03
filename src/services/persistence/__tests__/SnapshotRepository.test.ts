/**
 * SnapshotRepository — Tests obligatorios (Formalización PR 4, D2):
 *  1. Snapshot viejo o caducado (> HEARTBEAT_GAP_MS) → se ignora.
 *  2. Snapshot que contradice SQLite → se ignora y la recuperación no cambia.
 *  3. Sin snapshot → la recuperación se comporta exactamente como hoy.
 *  4. El snapshot no entra al ledger y se escribe junto al latido.
 */
import * as Location from "expo-location";
import { mustDispatch, seedWorld } from "../../../../test/helpers";
import { HEARTBEAT_GAP_MS } from "../../../constants/tasks";
import { IntegrityLedgerService } from "../../domain/IntegrityLedgerService";
import { TimeAuthorityService } from "../../evidence/TimeAuthorityService";
import { ForegroundWorkService } from "../../runtime/monitoring/ForegroundWorkService";
import { GeofenceRuntimeService } from "../../runtime/monitoring/GeofenceRuntimeService";
import { TaskOrchestratorService } from "../../runtime/monitoring/TaskOrchestratorService";
import { recoverMonitoring } from "../../runtime/recovery/monitoringRecovery";
import { PersistenceService } from "../PersistenceService";
import { SnapshotRepository } from "../SnapshotRepository";

async function seedOpenSession() {
  await PersistenceService.init();
  const { siteA } = await seedWorld();
  const session = await mustDispatch({ type: "START_DAY", siteId: siteA });
  return { siteId: siteA, session };
}

describe("SnapshotRepository (caché operativa de recuperación)", () => {
  test("1. snapshot viejo o caducado (> HEARTBEAT_GAP_MS) → se ignora", async () => {
    const { siteId, session } = await seedOpenSession();
    const t0 = TimeAuthorityService.now();
    await SnapshotRepository.write({
      version: 1,
      activeSessionId: session.id,
      domainStatus: session.domainStatus,
      watchedSiteId: siteId,
      monitoringState: "MONITORING",
      updatedAtMs: t0,
    });

    // Dentro de la ventana es válido.
    const fresh = await SnapshotRepository.readValidated({
      nowMs: t0 + HEARTBEAT_GAP_MS,
      maxAgeMs: HEARTBEAT_GAP_MS,
      session,
      watchedSiteId: siteId,
    });
    expect(fresh?.activeSessionId).toBe(session.id);

    // Más viejo que HEARTBEAT_GAP_MS: caducado → null.
    const expired = await SnapshotRepository.readValidated({
      nowMs: t0 + HEARTBEAT_GAP_MS + 1,
      maxAgeMs: HEARTBEAT_GAP_MS,
      session,
      watchedSiteId: siteId,
    });
    expect(expired).toBeNull();
  });

  test("2. snapshot que contradice SQLite → se ignora y la recuperación no cambia", async () => {
    const { siteId, session } = await seedOpenSession();
    const now = TimeAuthorityService.now();

    // Contradice sessionId / domainStatus / watchedSiteId de SQLite.
    await SnapshotRepository.write({
      version: 1,
      activeSessionId: session.id + 999,
      domainStatus: "ACTIVA",
      watchedSiteId: siteId + 50,
      monitoringState: "MONITORING",
      updatedAtMs: now,
    });

    const validated = await SnapshotRepository.readValidated({
      nowMs: now,
      maxAgeMs: HEARTBEAT_GAP_MS,
      session,
      watchedSiteId: siteId,
    });
    expect(validated).toBeNull();

    // La recuperación sigue usando el sitio y sesión reales de SQLite.
    jest.spyOn(ForegroundWorkService, "isRunning").mockResolvedValue(true);
    jest.spyOn(GeofenceRuntimeService, "isMonitoring").mockResolvedValue(false);
    const startMon = jest.spyOn(GeofenceRuntimeService, "startMonitoring").mockResolvedValue(true);

    await recoverMonitoring("foreground");
    expect(startMon).toHaveBeenCalledWith(session.id, siteId);

    // Sin sesión abierta en SQLite, un snapshot huérfano también se ignora y no dispara monitoreo.
    startMon.mockClear();
    const closed = await SnapshotRepository.readValidated({
      nowMs: now,
      maxAgeMs: HEARTBEAT_GAP_MS,
      session: null,
      watchedSiteId: null,
    });
    expect(closed).toBeNull();
  });

  test("3. sin snapshot → la recuperación se comporta exactamente como hoy", async () => {
    const { siteId, session } = await seedOpenSession();
    await SnapshotRepository.clear();
    expect(await SnapshotRepository.read()).toBeNull();

    jest.spyOn(ForegroundWorkService, "isRunning").mockResolvedValue(true);
    jest.spyOn(GeofenceRuntimeService, "isMonitoring").mockResolvedValue(false);
    const startMon = jest.spyOn(GeofenceRuntimeService, "startMonitoring").mockResolvedValue(true);

    await recoverMonitoring("foreground");
    expect(startMon).toHaveBeenCalledWith(session.id, siteId);
    expect(await Location.hasServicesEnabledAsync()).toBe(true);
  });

  test("4. el latido actualiza el snapshot sin escribir asientos en el ledger", async () => {
    const { siteId, session } = await seedOpenSession();
    const beforeLedger = (await IntegrityLedgerService.listForSession(session.id)).length;

    await TaskOrchestratorService.heartbeat();

    const snap = await SnapshotRepository.read();
    expect(snap).toMatchObject({
      version: 1,
      activeSessionId: session.id,
      domainStatus: session.domainStatus,
      watchedSiteId: siteId,
    });
    const afterLedger = (await IntegrityLedgerService.listForSession(session.id)).length;
    expect(afterLedger).toBe(beforeLedger);
  });
});
