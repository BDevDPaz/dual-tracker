/**
 * SnapshotRepository — Caché operativa de recuperación (Formalización PR 4, D2).
 *
 * Reglas estrictas:
 *  - Es SOLO caché (pista de carga). Jamás toma decisiones ni es fuente de verdad.
 *  - Nunca entra al libro append-only, no se sella y no forma parte de la evidencia.
 *  - Siempre se valida contra SQLite (sesión abierta + sitio vigilado) y caducidad
 *    (HEARTBEAT_GAP_MS) antes de aceptarse. Si no valida, se ignora sin efectos.
 */
import type { SessionRecord, SessionRecordStatus } from "../../core/contracts";
import { MONITORING_STATES, type MonitoringState } from "../../core/monitoringState";
import { PersistenceService } from "./PersistenceService";
import { KV_KEYS } from "./schema";

export interface OperationalSnapshot {
  version: 1;
  activeSessionId: number | null;
  domainStatus: SessionRecordStatus | null;
  watchedSiteId: number | null;
  monitoringState: MonitoringState;
  updatedAtMs: number;
}

const VALID_STATUSES: ReadonlySet<string> = new Set<SessionRecordStatus>([
  "ESPERANDO",
  "ACTIVA",
  "PAUSADA",
  "TRASLADO",
  "SALIDA",
  "CERRADA",
  "CUARENTENA",
]);

const VALID_MONITORING: ReadonlySet<string> = new Set<MonitoringState>(MONITORING_STATES);

function isNullableInt(v: unknown): v is number | null {
  return v === null || (typeof v === "number" && Number.isInteger(v) && v > 0);
}

function parseSnapshot(raw: unknown): OperationalSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  if (!isNullableInt(r.activeSessionId)) return null;
  if (!isNullableInt(r.watchedSiteId)) return null;
  if (r.domainStatus !== null && (typeof r.domainStatus !== "string" || !VALID_STATUSES.has(r.domainStatus))) {
    return null;
  }
  if (typeof r.monitoringState !== "string" || !VALID_MONITORING.has(r.monitoringState)) {
    return null;
  }
  if (typeof r.updatedAtMs !== "number" || !Number.isFinite(r.updatedAtMs) || r.updatedAtMs < 0) {
    return null;
  }
  return {
    version: 1,
    activeSessionId: r.activeSessionId,
    domainStatus: r.domainStatus as SessionRecordStatus | null,
    watchedSiteId: r.watchedSiteId,
    monitoringState: r.monitoringState as MonitoringState,
    updatedAtMs: r.updatedAtMs,
  };
}

export const SnapshotRepository = {
  async write(snapshot: OperationalSnapshot): Promise<void> {
    await PersistenceService.setKv(KV_KEYS.RUNTIME_SNAPSHOT, snapshot).catch(() => {});
  },

  async read(): Promise<OperationalSnapshot | null> {
    const raw = await PersistenceService.getKv<unknown>(KV_KEYS.RUNTIME_SNAPSHOT).catch(() => null);
    return parseSnapshot(raw);
  },

  async clear(): Promise<void> {
    await PersistenceService.deleteKv(KV_KEYS.RUNTIME_SNAPSHOT).catch(() => {});
  },

  /**
   * Lee y valida el snapshot contra caducidad (<= maxAgeMs) y contra la
   * verdad persistida en SQLite. Si falta, caducó o contradice a SQLite,
   * devuelve null y la recuperación continúa sin usarlo.
   */
  async readValidated(opts: {
    nowMs: number;
    maxAgeMs: number;
    session: SessionRecord | null;
    watchedSiteId: number | null;
  }): Promise<OperationalSnapshot | null> {
    const snap = await SnapshotRepository.read();
    if (!snap) return null;
    if (!Number.isFinite(opts.nowMs) || !Number.isFinite(opts.maxAgeMs) || opts.maxAgeMs < 0) return null;
    if (snap.updatedAtMs > opts.nowMs) return null;
    if (opts.nowMs - snap.updatedAtMs > opts.maxAgeMs) return null;

    if (opts.session === null) {
      if (snap.activeSessionId !== null || snap.domainStatus !== null || snap.watchedSiteId !== null) {
        return null;
      }
      return snap;
    }

    if (snap.activeSessionId !== opts.session.id) return null;
    if (snap.domainStatus !== opts.session.domainStatus) return null;
    if (snap.watchedSiteId !== opts.watchedSiteId) return null;
    return snap;
  },
};
