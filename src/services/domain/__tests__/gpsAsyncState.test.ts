import { CompanyPolicy } from "../../../core/contracts";
import { COMPANY } from "../../../../test/fixtures/session.fixture";
import { makeEnter, makeExit } from "../../../../test/fixtures/spatial.fixture";
import { mustDispatch, seedWorldAuto } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { IntegrityLedgerService } from "../IntegrityLedgerService";
import { PayrollEngineService } from "../PayrollEngineService";
import { SessionEngineService } from "../SessionEngineService";
import { compareSessionsToLedger } from "../sessionReplay";
import { PersistenceService } from "../../persistence/PersistenceService";

const POLICY: CompanyPolicy = { ...COMPANY, requireStartConfirmationOnArrival: false };

describe("DT-05 — asincronía GPS explícita (bookkeeping.gpsAsync)", () => {
  test("entrada deduplicada, limpieza con fix válido y persistencia sin alterar estado ni integridad", async () => {
    const { siteA } = await seedWorldAuto();
    const s0 = await mustDispatch({ type: "START_DAY", siteId: siteA });
    expect(s0.domainStatus).toBe("ESPERANDO");
    expect(s0.bookkeeping.gpsAsync).toBeUndefined();

    time.travel(60_000);
    const asyncAt = time.now();
    const s1 = await mustDispatch(
      {
        type: "GPS_ASYNC_ENTERED",
        kind: "ARRIVAL_PENDING",
        accuracyM: 185,
        reason: "ACCURACY_GT_RADIUS",
      },
      "GEOFENCE",
    );
    expect(s1.domainStatus).toBe("ESPERANDO");
    expect(s1.integrityClass).toBe("VALID");
    expect(s1.bookkeeping.gpsAsync).toEqual({
      kind: "ARRIVAL_PENDING",
      sinceMs: asyncAt,
      lastAccuracyM: 185,
    });

    const reloaded = await PersistenceService.getSession(s1.id);
    expect(reloaded?.bookkeeping.gpsAsync).toEqual({
      kind: "ARRIVAL_PENDING",
      sinceMs: asyncAt,
      lastAccuracyM: 185,
    });

    // Deduplicado mientras dure el mismo episodio
    time.travel(15_000);
    const dup = await SessionEngineService.dispatch(
      {
        type: "GPS_ASYNC_ENTERED",
        kind: "ARRIVAL_PENDING",
        accuracyM: 210,
        reason: "ACCURACY_GT_RADIUS",
      },
      "GEOFENCE",
    );
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.code).toBe("ILLEGAL_TRANSITION");

    // Limpieza al recibir fix confiable
    time.travel(20_000);
    const s2 = await mustDispatch(
      { type: "GPS_ASYNC_RESOLVED", resolution: "RELIABLE_FIX" },
      "GEOFENCE",
    );
    expect(s2.domainStatus).toBe("ESPERANDO");
    expect(s2.integrityClass).toBe("VALID");
    expect(s2.bookkeeping.gpsAsync).toBeNull();

    const entries = await IntegrityLedgerService.listForSession(s0.id);
    expect(entries.filter((e) => e.intent === "GPS_ASYNC_ENTERED")).toHaveLength(1);
    expect(entries.filter((e) => e.intent === "GPS_ASYNC_RESOLVED")).toHaveLength(1);
  });

  test("confirmación manual limpia ARRIVAL_PENDING y no afecta PayrollEngineService ni sessionReplay", async () => {
    const { siteA } = await seedWorldAuto();
    const s0 = await mustDispatch({ type: "START_DAY", siteId: siteA });

    time.travel(30_000);
    await mustDispatch(
      {
        type: "GPS_ASYNC_ENTERED",
        kind: "ARRIVAL_PENDING",
        accuracyM: 250,
        reason: "UNRELIABLE_FIX",
      },
      "GEOFENCE",
    );

    time.travel(60_000);
    const arrived = await mustDispatch({ type: "ARRIVAL_CONFIRMED", manualArrival: true }, "UI");
    expect(arrived.domainStatus).toBe("ACTIVA");
    expect(arrived.bookkeeping.gpsAsync).toBeNull();

    // Episodio de salida pendiente que se limpia al cerrar manualmente
    time.travel(2 * 3_600_000);
    const exitPending = await mustDispatch(
      {
        type: "GPS_ASYNC_ENTERED",
        kind: "EXIT_PENDING",
        accuracyM: 140,
        reason: "HYSTERESIS",
      },
      "GEOFENCE",
    );
    expect(exitPending.domainStatus).toBe("ACTIVA");
    expect(exitPending.bookkeeping.gpsAsync?.kind).toBe("EXIT_PENDING");

    time.travel(120_000);
    const closed = await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 }, "UI");
    expect(closed.domainStatus).toBe("CERRADA");
    expect(closed.bookkeeping.gpsAsync).toBeNull();

    // Nómina idéntica a una jornada sin episodios GPS_ASYNC_*
    const baseline = {
      ...closed,
      bookkeeping: { ...closed.bookkeeping, gpsAsync: undefined },
    };
    const nowMs = time.now();
    const pClosed = PayrollEngineService.previewSession(closed, { hourlyRate: 20, overtimeMultiplier: 1.5 }, POLICY, nowMs);
    const pBase = PayrollEngineService.previewSession(baseline, { hourlyRate: 20, overtimeMultiplier: 1.5 }, POLICY, nowMs);
    expect(pClosed).toEqual(pBase);

    // Reconstrucción desde el libro sigue dando MATCH
    const ledger = await IntegrityLedgerService.listForSession(s0.id);
    const [replay] = compareSessionsToLedger([closed], ledger, POLICY, nowMs);
    expect(replay.status).toBe("MATCH");
  });

  test("EXIT_DETECTED fiable limpia EXIT_PENDING", async () => {
    const { siteA } = await seedWorldAuto();
    const s0 = await mustDispatch({ type: "START_DAY", siteId: siteA });
    time.travel(60_000);
    await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: s0.id, siteId: siteA, timestampMs: time.now() }) },
      "GEOFENCE",
    );
    time.travel(3_600_000);
    await mustDispatch(
      { type: "GPS_ASYNC_ENTERED", kind: "EXIT_PENDING", accuracyM: 190, reason: "ACCURACY_GT_RADIUS" },
      "GEOFENCE",
    );
    time.travel(60_000);
    const exited = await mustDispatch(
      { type: "EXIT_DETECTED", fact: makeExit({ sessionId: s0.id, siteId: siteA, timestampMs: time.now() }) },
      "GEOFENCE",
    );
    expect(exited.domainStatus).toBe("SALIDA");
    expect(exited.bookkeeping.gpsAsync).toBeNull();
  });
});
