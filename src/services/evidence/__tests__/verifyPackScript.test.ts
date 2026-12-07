import { verifyManifestBundle } from "../../../../scripts/verify-pack";
import { EvidencePackService } from "../EvidencePackService";
import { HOUR, MONDAY_8AM } from "../../../../test/fixtures/session.fixture";
import { mustDispatch, seedWorld, startAndArrive } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { getWeekEnd, getWeekStart } from "../../../utils/dateUtils";

describe("REM-18 scripts/verify-pack.ts", () => {
  test("verifica un expediente real exportado y detecta alteración de payload o firma", async () => {
    const { siteA } = await seedWorld();
    await startAndArrive(siteA);
    time.travel(8 * HOUR);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 });
    const periodStart = getWeekStart(MONDAY_8AM);
    const periodEnd = getWeekEnd(MONDAY_8AM);
    time.set(MONDAY_8AM + 7 * 24 * HOUR);
    const sealed = await EvidencePackService.seal({ periodStart, periodEnd });
    expect(sealed.ok).toBe(true);
    if (!sealed.ok) return;

    const bundle = {
      manifest: sealed.data.manifest,
      statement: sealed.data.statement,
      evidence: sealed.data.evidence,
    };
    const ok = verifyManifestBundle(bundle);
    expect(ok).toEqual({
      valid: true,
      packId: sealed.data.id,
      manifestVersion: sealed.data.manifest.manifestVersion,
      scheme: "Ed25519",
      failures: [],
    });

    const tampered = JSON.parse(JSON.stringify(bundle));
    tampered.statement.grossEstimate = 99999;
    const bad = verifyManifestBundle(tampered);
    expect(bad.valid).toBe(false);
    expect(bad.failures).toContain("STATEMENT_HASH");
  });
});
