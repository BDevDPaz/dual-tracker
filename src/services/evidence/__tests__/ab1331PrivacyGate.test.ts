import {
  isOffDutyStatus,
  privacyGateStateForStatus,
  sanitizeSpatialFactForAb1331,
} from "../ab1331PrivacyGate";
import { SessionEngineService } from "../../domain/SessionEngineService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { seedSite } from "../../../../test/helpers";
import { MONDAY_8AM, makeSession } from "../../../../test/fixtures/session.fixture";
import { makeBreadcrumb, makeEnter } from "../../../../test/fixtures/spatial.fixture";

describe("AB 1331 Privacy Gate", () => {
  test("suspende telemetría en PAUSADA, CERRADA y NO_INICIADA", () => {
    for (const st of ["PAUSADA", "CERRADA", "NO_INICIADA"] as const) {
      expect(isOffDutyStatus(st)).toBe(true);
      expect(privacyGateStateForStatus(st)).toBe("AB1331_OFF_DUTY_TELEMETRY_SUSPENDED");
    }
    for (const st of ["ESPERANDO", "ACTIVA", "TRASLADO", "SALIDA"] as const) {
      expect(isOffDutyStatus(st)).toBe(false);
      expect(privacyGateStateForStatus(st)).toBe("AB1331_ON_DUTY_ACTIVE");
    }
  });

  test("sanitizeSpatialFactForAb1331 elimina lat/lon fuera de turno", () => {
    const raw = makeEnter({ lat: 34.0522, lon: -118.2437 });
    const sanitized = sanitizeSpatialFactForAb1331(raw, "PAUSADA");
    expect(sanitized.lat).toBeNull();
    expect(sanitized.lon).toBeNull();
    expect(sanitized.privacyGateState).toBe("AB1331_OFF_DUTY_TELEMETRY_SUSPENDED");

    const onDuty = sanitizeSpatialFactForAb1331(raw, "ACTIVA");
    expect(onDuty.lat).toBe(34.0522);
    expect(onDuty.lon).toBe(-118.2437);
    expect(onDuty.privacyGateState).toBe("AB1331_ON_DUTY_ACTIVE");
  });

  test("SessionEngineService.recordSpatialFact bloquea BREADCRUMB y limpia coordenadas en PAUSADA", async () => {
    await PersistenceService.init();
    const siteId = await seedSite();
    const session = makeSession({
      id: 1,
      siteId,
      domainStatus: "PAUSADA",
      declaredStartAtMs: MONDAY_8AM,
      actualStartAtMs: MONDAY_8AM,
    });
    await PersistenceService.insertSession(session);

    const crumbId = await SessionEngineService.recordSpatialFact(
      makeBreadcrumb({ sessionId: session.id, siteId, timestampMs: MONDAY_8AM + 60_000 }),
    );
    expect(crumbId).toBe(0);

    const dropId = await SessionEngineService.recordSpatialFact({
      sessionId: session.id,
      type: "PROVIDER_LOSS",
      lat: 34.0522,
      lon: -118.2437,
      accuracyM: 10,
      timestampMs: MONDAY_8AM + 120_000,
      source: "gps",
      reliable: false,
      reason: "PROVIDER_LOSS",
      siteId,
    });
    expect(dropId).toBeGreaterThan(0);

    const facts = await PersistenceService.listSpatialFacts(session.id);
    expect(facts).toHaveLength(1);
    expect(facts[0].type).toBe("PROVIDER_LOSS");
    expect(facts[0].lat).toBeNull();
    expect(facts[0].lon).toBeNull();
  });
});
