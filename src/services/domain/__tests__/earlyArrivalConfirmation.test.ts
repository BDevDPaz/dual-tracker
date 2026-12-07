import { COMPANY } from "../../../../test/fixtures/session.fixture";
import { makeEnter } from "../../../../test/fixtures/spatial.fixture";
import { mustDispatch, seedWorld } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { SettingsService } from "../../persistence/SettingsService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { IntegrityLedgerService } from "../IntegrityLedgerService";
import { PayrollEngineService } from "../PayrollEngineService";
import { SessionEngineService } from "../SessionEngineService";
import { compareSessionsToLedger } from "../sessionReplay";

describe("DT-06 — confirmación de inicio tras llegada temprana (optativa)", () => {
  test("defecto (REM-19): ARRIVAL_CONFIRMED espera CONFIRM_WORK_START; con bandera apagada activa de inmediato", async () => {
    const { siteA } = await seedWorld();
    const def = await SettingsService.load();
    expect(def.company.requireStartConfirmationOnArrival).toBe(true);
    const sDef = await mustDispatch({ type: "START_DAY", siteId: siteA });
    time.travel(5 * 60_000);
    const waiting = await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: sDef.id, siteId: siteA, timestampMs: time.now() }) },
      "GEOFENCE",
    );
    expect(waiting.domainStatus).toBe("ESPERANDO");
    expect(waiting.bookkeeping.arrivedAtMs).toBe(time.now());
    const started = await mustDispatch({ type: "CONFIRM_WORK_START" }, "UI");
    expect(started.domainStatus).toBe("ACTIVA");
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 });

    await SettingsService.saveCompany({ ...COMPANY, requireStartConfirmationOnArrival: false });
    const s0 = await mustDispatch({ type: "START_DAY", siteId: siteA });
    time.travel(10 * 60_000);
    const arriveAt = time.now();
    const arrived = await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: s0.id, siteId: siteA, timestampMs: arriveAt }) },
      "GEOFENCE",
    );
    expect(arrived.domainStatus).toBe("ACTIVA");
    expect(arrived.actualStartAtMs).toBe(arriveAt);
    expect(arrived.bookkeeping.arrivedAtMs).toBeNull();

    const rejected = await SessionEngineService.dispatch({ type: "CONFIRM_WORK_START" }, "UI");
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.code).toBe("ILLEGAL_TRANSITION");
  });

  test("bandera encendida: no suma tiempo entre arrivedAtMs y CONFIRM_WORK_START y queda en el libro", async () => {
    const { siteA } = await seedWorld();
    const policy = { ...COMPANY, requireStartConfirmationOnArrival: true, scheduledShiftStartHHmm: "08:00" };
    await SettingsService.saveCompany(policy);

    const s0 = await mustDispatch({ type: "START_DAY", siteId: siteA });
    time.travel(5 * 60_000);
    const arriveAt = time.now();

    const early = await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: s0.id, siteId: siteA, timestampMs: arriveAt }) },
      "GEOFENCE",
    );
    expect(early.domainStatus).toBe("ESPERANDO");
    expect(early.actualStartAtMs).toBeNull();
    expect(early.bookkeeping.arrivedAtMs).toBe(arriveAt);

    // Persistencia SQLite conserva arrivedAtMs
    const reloaded = await PersistenceService.getSession(early.id);
    expect(reloaded?.bookkeeping.arrivedAtMs).toBe(arriveAt);

    // 25 minutos esperando antes del turno: 0 minutos trabajados
    time.travel(25 * 60_000);
    const midPreview = PayrollEngineService.previewSession(
      early,
      { hourlyRate: 20, overtimeMultiplier: 1.5 },
      policy,
      time.now(),
    );
    expect(midPreview?.netMinutes ?? 0).toBe(0);
    expect(midPreview?.grossEstimate ?? 0).toBe(0);

    // Confirmación explícita de inicio efectivo
    const workStartAt = time.now();
    const active = await mustDispatch({ type: "CONFIRM_WORK_START" }, "UI");
    expect(active.domainStatus).toBe("ACTIVA");
    expect(active.actualStartAtMs).toBe(workStartAt);
    expect(active.bookkeeping.arrivedAtMs).toBeNull();

    // 60 minutos después: solo cuenta desde CONFIRM_WORK_START (60 min, no 85 min)
    time.travel(60 * 60_000);
    const closed = await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 }, "UI");
    const finalPreview = PayrollEngineService.previewSession(
      closed,
      { hourlyRate: 20, overtimeMultiplier: 1.5 },
      policy,
      time.now(),
    );
    expect(finalPreview?.netMinutes).toBe(60);

    const entries = await IntegrityLedgerService.listForSession(s0.id);
    expect(entries.some((e) => e.intent === "ARRIVAL_CONFIRMED" && e.reason === "ARRIVAL_RECORDED_AWAITING_START")).toBe(true);
    expect(entries.some((e) => e.intent === "CONFIRM_WORK_START" && e.reason === "WORK_START_CONFIRMED")).toBe(true);

    const [replay] = compareSessionsToLedger([closed], entries, policy, time.now());
    expect(replay.status).toBe("MATCH");
  });
});
