/**
 * LoggingService — Persistencia (Propuesta Técnica §4.9)
 * ============================================================================
 * Fusiona logger.ts, loggingAdapter y audit_logs del código heredado.
 * Dos streams explícitos:
 *  - SYSTEM: diagnóstico operativo (tabla system_logs).
 *  - AUDIT: hechos con efecto de nómina o integridad (tabla audit_logs).
 *    Ojo: el AUDIT stream es operativo; la evidencia legal es el
 *    IntegrityLedger (append-only con hash encadenado).
 * Cola de arranque si SQLite aún no está lista (portado del código heredado).
 */
import type * as SQLite from "expo-sqlite";
import { TimeAuthorityService } from "../evidence/TimeAuthorityService";
import { serializeError } from "../../utils/serializeError";

export type LogColor = "VERDE" | "AMARILLO" | "NARANJA" | "AZUL" | "BLANCO" | "ROJO";
export type LogSeverity = "INFO" | "WARN" | "ERROR" | "DEBUG" | "EVENT";

export interface SystemLogEntry {
  color: LogColor;
  category: string;
  severity: LogSeverity;
  message: string;
  metadata?: unknown;
  sessionId?: number | null;
  eventType?: string | null;
  triggerSource?: string | null;
  reason?: string | null;
  fromState?: string | null;
  toState?: string | null;
}

export interface AuditLogEntry {
  sessionId: number | null;
  actionType: string;
  details: string;
}

type QueuedSystem = SystemLogEntry & { timestamp: number; timestampStr: string };
type QueuedAudit = AuditLogEntry & { timestamp: number };

const systemQueue: QueuedSystem[] = [];
const auditQueue: QueuedAudit[] = [];
let db: SQLite.SQLiteDatabase | null = null;
let criticalListener: ((entry: SystemLogEntry) => void) | null = null;
let logWriteChain: Promise<void> = Promise.resolve();

function isLocked(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  return /database is locked|SQLITE_BUSY/i.test(msg);
}

function enqueueLogWrite(work: () => Promise<void>): Promise<void> {
  const run = async () => {
    const delays = [100, 250, 500];
    for (let i = 0; ; i++) {
      try {
        await work();
        return;
      } catch (e) {
        if (!isLocked(e) || i >= delays.length) throw e;
        await new Promise((r) => setTimeout(r, delays[i]));
      }
    }
  };
  const next = logWriteChain.then(run, run);
  logWriteChain = next.catch(() => undefined);
  return next;
}

const ICONS: Record<LogColor, string> = {
  VERDE: "🟢",
  AMARILLO: "🟡",
  NARANJA: "🟠",
  AZUL: "🔵",
  BLANCO: "⚪️",
  ROJO: "🔴",
};

/**
 * FieldCrypto v1.3 §17 ("LoggingService sin campos sensibles"): claves que
 * nunca se registran. Defensa en profundidad: los llamadores ya no las pasan
 * (test estático), y si llegaran, se redactan antes de consola y SQLite.
 */
export const SENSITIVE_LOG_KEYS = [
  "note",
  "manualNote",
  "alias",
  "clientName",
  "address",
  "notes",
  "lat",
  "lon",
  "latitude",
  "longitude",
  "coords",
  "targetLat",
  "targetLon",
  "companyEmail",
  "plaintext",
  "masterKey",
] as const;
const SENSITIVE = new Set<string>(SENSITIVE_LOG_KEYS);

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object" || depth > 5) return value;
  if (value instanceof Error) return value;
  if (Array.isArray(value)) return value.map((v) => redactSensitive(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE.has(k) ? "[redactado]" : redactSensitive(v, depth + 1);
  }
  return out;
}

function safeMetadata(metadata: unknown): string | null {
  if (metadata === undefined) return null;
  return serializeError(metadata);
}

async function writeSystem(entry: QueuedSystem): Promise<void> {
  if (!db) return;
  try {
    await enqueueLogWrite(async () => {
      if (!db) return;
      await db.runAsync(
      `INSERT INTO system_logs (
        timestamp, timestamp_str, color, categoria, severidad, mensaje, metadata,
        session_id, event_type, trigger_source, reason, from_state, to_state, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        entry.timestamp,
        entry.timestampStr,
        entry.color,
        entry.category,
        entry.severity,
        entry.message,
        safeMetadata(entry.metadata),
        entry.sessionId ?? null,
        entry.eventType ?? null,
        entry.triggerSource ?? null,
        entry.reason ?? null,
        entry.fromState ?? null,
        entry.toState ?? null,
      ],
      );
    });
  } catch (e) {
    if (__DEV__) console.error("❌ LoggingService: fallo guardando system_log", e);
  }
}

async function writeAudit(entry: QueuedAudit): Promise<void> {
  if (!db) return;
  try {
    await enqueueLogWrite(async () => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO audit_logs (session_id, action_type, details, timestamp) VALUES (?, ?, ?, ?)`,
        [entry.sessionId, entry.actionType, entry.details, entry.timestamp],
      );
    });
  } catch (e) {
    if (__DEV__) console.error("❌ LoggingService: fallo guardando audit_log", e);
  }
}

export const LoggingService = {
  /** Lo llama PersistenceService.init() cuando SQLite está lista; vacía la cola de arranque. */
  async attachDatabase(database: SQLite.SQLiteDatabase): Promise<void> {
    db = database;
    while (systemQueue.length) {
      const e = systemQueue.shift();
      if (e) await writeSystem(e);
    }
    while (auditQueue.length) {
      const e = auditQueue.shift();
      if (e) await writeAudit(e);
    }
  },

  /** Listener para errores críticos (FeedbackService lo registra en boot). */
  onCritical(listener: ((entry: SystemLogEntry) => void) | null): void {
    criticalListener = listener;
  },

  /** Stream SYSTEM. */
  system(entry: SystemLogEntry): void {
    const timestamp = TimeAuthorityService.now();
    if (entry.metadata !== undefined) entry = { ...entry, metadata: redactSensitive(entry.metadata) };
    const full: QueuedSystem = { ...entry, timestamp, timestampStr: TimeAuthorityService.nowIso() };

    if (__DEV__) {
      const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${entry.message}`;
      const hasMeta = entry.metadata !== undefined && entry.metadata !== null && entry.metadata !== "null";
      const logFn = entry.severity === "ERROR" ? console.error : entry.severity === "WARN" ? console.warn : console.log;
      if (hasMeta) logFn(msg, entry.metadata);
      else logFn(msg);
    }

    if (db) void writeSystem(full);
    else systemQueue.push(full);

    if (entry.severity === "ERROR" && entry.category === "ERROR_CRITICO") {
      try {
        criticalListener?.(entry);
      } catch {
        // el listener nunca debe romper el logging
      }
    }
  },

  /** Stream AUDIT. */
  async audit(entry: AuditLogEntry): Promise<void> {
    const full: QueuedAudit = { ...entry, timestamp: TimeAuthorityService.now() };
    if (db) await writeAudit(full);
    else auditQueue.push(full);
  },

  /** Atajo compatible con la firma `log(color, categoria, severidad, mensaje, metadata)` del código heredado. */
  log(color: LogColor, category: string, severity: LogSeverity, message: string, metadata?: unknown): void {
    LoggingService.system({ color, category, severity, message, metadata });
  },
};
