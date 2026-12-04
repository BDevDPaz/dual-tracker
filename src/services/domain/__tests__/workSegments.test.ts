import { CompanyPolicy } from "../../../core/contracts";
import { COMPANY, makeClosedSession } from "../../../../test/fixtures/session.fixture";
import { makeEnter } from "../../../../test/fixtures/spatial.fixture";
import { mustDispatch, seedWorld, startAndArrive } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { companyCalendar } from "../../../utils/companyPolicy";
import { EvidencePackService } from "../../evidence/EvidencePackService";
import { PayrollEngineService, computeSessionMinutes } from "../PayrollEngineService";
import { periodSliceOf } from "../periodSlice";
import { siteMinutesFromSession } from "../siteMinutes";
import { deriveWorkSegments, validateWorkSegments } from "../workSegments";

const POLICY: CompanyPolicy = COMPANY;
const HOUR = 3_600_000;
const MIN = 60_000;

describe("DT-08 — tramos homogéneos (WorkSegment + deriveWorkSegments)", () => {
  test("validateWorkSegments detecta solapes, duración negativa y doble apertura", () => {
    expect(
      validateWorkSegments([
        { id: "a", kind: "SITE_WORK", siteId: 1, startAtMs: 0, endAtMs: 100, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
        { id: "b", kind: "TRANSIT", siteId: 2, startAtMs: 100, endAtMs: 200, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
        { id: "c", kind: "SITE_WORK", siteId: 2, startAtMs: 200, endAtMs: null, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
      ]),
    ).toEqual({ ok: true });

    expect(
      validateWorkSegments([
        { id: "a", kind: "SITE_WORK", siteId: 1, startAtMs: 0, endAtMs: 150, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
        { id: "b", kind: "TRANSIT", siteId: 2, startAtMs: 100, endAtMs: 200, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
      ]).ok,
    ).toBe(false);

    expect(
      validateWorkSegments([
        { id: "a", kind: "SITE_WORK", siteId: 1, startAtMs: 0, endAtMs: null, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
        { id: "b", kind: "TRANSIT", siteId: 2, startAtMs: 100, endAtMs: null, paid: true, rateMultiplier: 1, countsTowardOvertime: true },
      ]).ok,
    ).toBe(false);
  });

  test("jornada multi-destino y traslado cancelado: sin solape, un único abierto y cuadre 1:1 en nómina y sitios", async () => {
    const { siteA, siteB } = await seedWorld();
    const s0 = await startAndArrive(siteA, 5 * MIN);
    // Abierta en ACTIVA → 1 tramo abierto
    const openSegs = deriveWorkSegments(s0, POLICY);
    expect(validateWorkSegments(openSegs)).toEqual({ ok: true });
    expect(openSegs.filter((g) => g.endAtMs === null)).toHaveLength(1);

    // 60 min en sitio A, traslado 30 min a sitio B, 90 min en sitio B
    time.travel(60 * MIN);
    const t1 = await mustDispatch({ type: "TRANSFER_START", toSiteId: siteB }, "UI");
    const transitOpenSegs = deriveWorkSegments(t1, POLICY);
    expect(validateWorkSegments(transitOpenSegs)).toEqual({ ok: true });
    expect(transitOpenSegs.filter((g) => g.endAtMs === null)).toHaveLength(1);
    expect(transitOpenSegs[transitOpenSegs.length - 1].kind).toBe("TRANSIT");

    time.travel(30 * MIN);
    await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: s0.id, siteId: siteB, timestampMs: time.now() }) },
      "GEOFENCE",
    );

    // Segundo traslado de vuelta a A que se cancela a los 15 min
    time.travel(90 * MIN);
    await mustDispatch({ type: "TRANSFER_START", toSiteId: siteA }, "UI");
    time.travel(15 * MIN);
    await mustDispatch({ type: "TRANSFER_CANCEL", note: "llamó el encargado" }, "UI");

    time.travel(30 * MIN);
    const closed = await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 }, "UI");

    const finalSegs = deriveWorkSegments(closed, POLICY);
    expect(validateWorkSegments(finalSegs)).toEqual({ ok: true });
    expect(finalSegs.some((g) => g.endAtMs === null)).toBe(false);
    expect(finalSegs.map((g) => g.kind)).toEqual(["SITE_WORK", "TRANSIT", "SITE_WORK", "TRANSIT_CANCELLED", "SITE_WORK"]);

    const mins = computeSessionMinutes(closed, POLICY, time.now())!;
    expect(mins.workMinutes).toBe(60 + 90 + 30);
    expect(mins.transitPaidMinutes).toBe(30 + 15);

    const bySite = siteMinutesFromSession(closed, time.now());
    expect(bySite).toEqual([
      { siteId: siteA, minutes: 60 },
      { siteId: siteB, minutes: 90 + 30 },
    ]);
  });

  test("cruce de medianoche y RESOLVE_SPLIT conservan invariantes y totales", async () => {
    const { siteA } = await seedWorld();
    await startAndArrive(siteA, 0);
    time.travel(6 * HOUR);
    const closed = await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 }, "UI");

    const start = closed.actualStartAtMs ?? closed.declaredStartAtMs;
    const splitAt = start + 2 * HOUR;
    const resSplit = await mustDispatch({ type: "RESOLVE_SPLIT", sessionId: closed.id, splitAtMs: splitAt, note: "división de turno" }, "UI");
    expect(validateWorkSegments(deriveWorkSegments(resSplit, POLICY))).toEqual({ ok: true });
    expect(computeSessionMinutes(resSplit, POLICY, time.now())?.workMinutes).toBe(120);

    // Cruce de medianoche en periodSliceOf
    const midnightSession = makeClosedSession(Date.UTC(2026, 9, 13, 6, 0), 4);
    const slice = periodSliceOf(
      midnightSession,
      Date.UTC(2026, 9, 12, 7, 0),
      Date.UTC(2026, 9, 13, 6, 59, 59, 999),
      companyCalendar(POLICY),
      Date.UTC(2026, 9, 14, 0, 0),
    );
    expect(slice).not.toBeNull();
    expect(slice?.zeroDuration).toBe(false);
  });

  test("sellado en EvidencePackService produce contentHash y verificación válidos", async () => {
    const { siteA, siteB } = await seedWorld();
    const s0 = await startAndArrive(siteA, 0);
    time.travel(60 * MIN);
    await mustDispatch({ type: "TRANSFER_START", toSiteId: siteB }, "UI");
    time.travel(30 * MIN);
    await mustDispatch(
      { type: "ARRIVAL_CONFIRMED", fact: makeEnter({ sessionId: s0.id, siteId: siteB, timestampMs: time.now() }) },
      "GEOFENCE",
    );
    time.travel(120 * MIN);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 }, "UI");

    const start = s0.actualStartAtMs ?? s0.declaredStartAtMs;
    const seal = await EvidencePackService.seal({
      periodStart: start - HOUR,
      periodEnd: time.now() + HOUR,
      allowUncertified: true,
    });
    expect(seal.ok).toBe(true);
    if (seal.ok) {
      const verify = await EvidencePackService.verify(seal.data);
      expect(verify.valid).toBe(true);
      const preview = PayrollEngineService.previewSession(
        s0,
        { hourlyRate: 20, overtimeMultiplier: 1.5 },
        POLICY,
        time.now(),
      );
      expect(preview).not.toBeNull();
    }
  });
});
