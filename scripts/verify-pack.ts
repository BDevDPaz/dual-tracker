/**
 * Verificador independiente de expedientes Dual Tracker (REM-18).
 * Uso: npx tsx scripts/verify-pack.ts <ruta/al/manifest_<packId>.json>
 * No depende de Expo, React Native ni la base SQLite del teléfono.
 */
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

export interface StandaloneVerifyResult {
  valid: boolean;
  packId: string | null;
  manifestVersion: number;
  scheme: "Ed25519" | "unsigned-v1";
  failures: string[];
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v === undefined ? null : v)).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function b64urlToBuf(input: string): Buffer {
  const norm = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, "base64");
}

function packHashBody(m: Record<string, unknown>): Record<string, unknown> {
  const base: Record<string, unknown> = {
    packId: m.packId,
    periodStart: m.periodStart,
    periodEnd: m.periodEnd,
    sealedAtMs: m.sealedAtMs,
    policyId: m.policyId,
    sessionIds: m.sessionIds,
    statementHash: m.statementHash,
    evidenceHash: m.evidenceHash,
    certified: m.certified,
  };
  if (m.manifestVersion === undefined) return base;
  const v2 = { ...base, manifestVersion: m.manifestVersion, contentHash: m.contentHash ?? null };
  if (Number(m.manifestVersion ?? 0) < 3) return v2;
  const v3 = { ...v2, sealWarnings: m.sealWarnings ?? [] };
  if (Number(m.manifestVersion ?? 0) < 5) return v3;
  const v5 = {
    ...v3,
    appVersion: m.appVersion ?? null,
    versionCode: m.versionCode ?? null,
    gitCommit: m.gitCommit ?? null,
    sessionTimeZones: m.sessionTimeZones ?? [],
  };
  if (Number(m.manifestVersion ?? 0) < 6) return v5;
  return { ...v5, payrollTerms: m.payrollTerms ?? null };
}

function verifyEd25519(body: Record<string, unknown>, packHash: string, sig: Record<string, unknown>): boolean {
  try {
    if (sig.algorithm !== "Ed25519") return false;
    const rawPub = b64urlToBuf(String(sig.publicKey ?? ""));
    const rawSig = b64urlToBuf(String(sig.value ?? ""));
    if (rawPub.length !== 32 || rawSig.length !== 64) return false;
    // DER SPKI prefix para Ed25519 (RFC 8410): 30 2a 30 05 06 03 2b 65 70 03 21 00 + 32 bytes
    const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
    const keyObj = crypto.createPublicKey({ key: Buffer.concat([spkiPrefix, rawPub]), format: "der", type: "spki" });
    const msg = Buffer.from(canonicalJson({ ...body, packHash }), "utf8");
    return crypto.verify(null, msg, keyObj, rawSig);
  } catch {
    return false;
  }
}

export function verifyManifestBundle(bundle: unknown): StandaloneVerifyResult {
  const failures: string[] = [];
  if (!bundle || typeof bundle !== "object") {
    return { valid: false, packId: null, manifestVersion: 0, scheme: "unsigned-v1", failures: ["INVALID_JSON"] };
  }
  const rootObj = bundle as { manifest?: Record<string, unknown>; statement?: Record<string, unknown>; evidence?: Record<string, unknown> };
  const m = rootObj.manifest;
  const st = rootObj.statement;
  const ev = rootObj.evidence;
  if (!m || !st || !ev) {
    return { valid: false, packId: null, manifestVersion: 0, scheme: "unsigned-v1", failures: ["MISSING_SECTIONS"] };
  }
  const version = Number(m.manifestVersion ?? 0);
  const packId = typeof m.packId === "string" ? m.packId : null;

  const { sessionClasses: _sc, ...stRest } = st;
  if (sha256Hex(canonicalJson({ ...stRest, packHash: null })) !== m.statementHash) failures.push("STATEMENT_HASH");
  if (sha256Hex(canonicalJson(ev)) !== m.evidenceHash) failures.push("EVIDENCE_HASH");

  const body = packHashBody(m);
  const expectedPackHash = sha256Hex(canonicalJson(body));
  if (expectedPackHash !== m.packHash) failures.push("PACK_HASH");
  if (st.packHash !== m.packHash) failures.push("STATEMENT_PACK_HASH");

  let scheme: "Ed25519" | "unsigned-v1" = "unsigned-v1";
  const sig = m.signature as Record<string, unknown> | undefined;
  const unsignedOnPurpose = Array.isArray(m.sealWarnings) && m.sealWarnings.some((w) => (w as { code?: string })?.code === "PACK_UNSIGNED");
  if (version >= 4 && sig) {
    if (!verifyEd25519(body, String(m.packHash ?? ""), sig)) failures.push("SIGNATURE");
    else scheme = "Ed25519";
  } else if (version >= 4 && !unsignedOnPurpose) {
    failures.push("SIGNATURE_MISSING");
  }

  if (version >= 5) {
    const rows = Array.isArray(ev.ledgerHashes) ? (ev.ledgerHashes as Record<string, unknown>[]) : [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (typeof row.prevHash !== "string" || typeof row.payloadJson !== "string") {
        failures.push("LEDGER_EXPORT");
        break;
      }
      if (sha256Hex(`${row.prevHash}${row.payloadJson}`) !== row.hash) {
        failures.push("LEDGER_HASH");
        break;
      }
      if (i > 0 && row.prevHash !== rows[i - 1].hash) {
        failures.push("LEDGER_LINK");
        break;
      }
    }
  }

  return { valid: failures.length === 0, packId, manifestVersion: version, scheme, failures };
}

if (require.main === module) {
  const target = process.argv[2];
  if (!target) {
    console.error("Uso: npx tsx scripts/verify-pack.ts <manifest_<packId>.json>");
    process.exit(2);
  }
  const abs = path.resolve(target);
  const parsed = JSON.parse(fs.readFileSync(abs, "utf8"));
  const res = verifyManifestBundle(parsed);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.valid ? 0 : 1);
}
