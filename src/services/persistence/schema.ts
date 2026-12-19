/**
 * Esquema SQLite canónico de Dual Tracker V1.0.0 (Fase 0: "Dejar de añadir campos
 * ad hoc en SQLite"). Base: src/database/db.ts del código heredado (WAL, PRAGMAs,
 * migraciones aditivas), con tablas nuevas para sitios, ledger, hechos
 * espaciales, packs y cola offline.
 *
 * Cambios deliberados respecto al código heredado:
 *  - `is_deleted` explícito. En el código heredado el borrado lógico ponía status='CLOSED'
 *    y el mapeo leía CLOSED como isDeleted, así que toda jornada cerrada
 *    aparecía como borrada.
 *  - Estados en español (máquina de siete estados de la propuesta).
 *  - Base nueva (`dual_tracker_v1.db`). La migración de datos desde
 *    la base del código heredado queda como TODO (ver mappers.mapLegacyStatus).
 */
export const DB_NAME = "dual_tracker_v1.db";
// v2: reparación de date_string; v3: FieldCrypto v1.3 (DDL sin clave + paso de datos con clave, §7).
// v4: claves foráneas (reconstrucción de tablas) y recorded_timezone.
// v5: spatial_facts.mocked (ubicación simulada). Columna NULL: las filas viejas siguen.
// v6: service_health (último latido por componente). Tabla nueva: no toca filas viejas.
// v7: sites.arrival_dwell_ms (NULL = usar el ajuste global) e índice único de prev_hash si no hay duplicados.
// v8: sessions.hourly_rate_snapshot (tarifa vigente al iniciar la jornada). NULL en jornadas
//     anteriores: la nómina usa la tarifa actual como respaldo y lo marca (RATE_FALLBACK_CURRENT).
// v9: sessions.compliance_json (renuncias de comida y respuesta de descanso). NULL si no hay.
// v10: sessions.gps_async_json (asincronía GPS explícita, DT-05). NULL si no hay espera activa.
// v11: sessions.arrived_at_ms (llegada temprana pendiente de confirmación de inicio, DT-06).
// v12: settings.profile ampliado (contacto de emergencia cifrado, días laborales, horario de silencio, sonido y vibración).
export const SCHEMA_VERSION = 12;

/**
 * Época de instalación (PR2, D18). Si la base de prueba ya tiene jornadas o
 * asientos de una época anterior, se borra y el ledger empieza de cero.
 * No es una migración: la app no está publicada.
 */
export const INSTALL_EPOCH = "pr2-12.3";

/** Columnas aditivas de sessions (spec v1.3 §5.3). También en CREATE_TABLES_SQL. */
export const SESSION_ADDED_COLUMNS: [string, string][] = [
  ["pauses_json", "TEXT NOT NULL DEFAULT '[]'"],
  ["pauses_source", "TEXT NOT NULL DEFAULT 'RECORDED'"],
  ["breaks_clipped", "INTEGER NOT NULL DEFAULT 0"],
  ["split_from_session_id", "INTEGER"], // P4 RESOLVE_SPLIT (§5.4)
  ["cert_blockers_json", "TEXT NOT NULL DEFAULT '[]'"], // FieldCrypto §12
  ["recorded_timezone", "TEXT"],
];

/**
 * v8: columnas de sessions que se añaden DESPUÉS de ensureForeignKeys. La
 * reconstrucción v4 copia una lista fija de columnas; si esta columna se
 * añadiera antes, una base pre-v4 la perdería al reconstruirse.
 */
export const SESSION_V8_COLUMNS: [string, string][] = [["hourly_rate_snapshot", "REAL"]];

/**
 * v9: igual que v8, después de la reconstrucción de foráneas. La copia v4 no
 * conoce esta columna; se añade cuando el esquema ya está reconstruido.
 */
export const SESSION_V9_COLUMNS: [string, string][] = [["compliance_json", "TEXT"]];

/** v10 (DT-05): espera de señal GPS fiable. */
export const SESSION_V10_COLUMNS: [string, string][] = [["gps_async_json", "TEXT"]];

/** v11 (DT-06): llegada registrada antes del inicio efectivo. */
export const SESSION_V11_COLUMNS: [string, string][] = [["arrived_at_ms", "INTEGER"]];

/** Columnas aditivas de sites (spec v1.3 §7): coordenadas cifradas; las REAL quedan en NULL. v7: espera de llegada. */
export const SITE_ADDED_COLUMNS: [string, string][] = [
  ["target_coords_enc", "TEXT"],
  ["arrival_dwell_ms", "INTEGER"],
];

/** Cola del portal (tanda 2): clave de idempotencia y espera del reintento. */
export const OFFLINE_QUEUE_ADDED_COLUMNS: [string, string][] = [
  ["idempotency_key", "TEXT"],
  ["next_attempt_at_ms", "INTEGER"],
];

/** Hechos espaciales: flag de proveedor simulado. NULL en filas anteriores. */
export const SPATIAL_ADDED_COLUMNS: [string, string][] = [["mocked", "INTEGER"]];

/**
 * Triggers append-only del ledger. Solo la restauración de una copia (reemplazo
 * total, dentro de UNA transacción) los quita y los vuelve a crear antes del
 * COMMIT; si algo falla, el ROLLBACK también devuelve los triggers.
 */
export const LEDGER_APPEND_ONLY_TRIGGERS_SQL = `
  CREATE TRIGGER IF NOT EXISTS trg_ledger_no_update
    BEFORE UPDATE ON ledger_entries
    BEGIN SELECT RAISE(ABORT, 'ledger_entries es append-only'); END;
  CREATE TRIGGER IF NOT EXISTS trg_ledger_no_delete
    BEFORE DELETE ON ledger_entries
    BEGIN SELECT RAISE(ABORT, 'ledger_entries es append-only'); END;
`;

export const CREATE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    declared_start_ms INTEGER NOT NULL,
    actual_start_ms INTEGER,
    end_ms INTEGER,
    domain_status TEXT NOT NULL,
    site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
    client_id TEXT,
    lunch_taken INTEGER NOT NULL DEFAULT 0,
    lunch_start_ms INTEGER,
    lunch_end_ms INTEGER,
    lunch_deducted_min INTEGER,
    total_paused_ms INTEGER NOT NULL DEFAULT 0,
    transit_segments_json TEXT NOT NULL DEFAULT '[]',
    integrity_class TEXT NOT NULL DEFAULT 'VALID',
    integrity_reason TEXT NOT NULL DEFAULT 'CLEAN',
    policy_id TEXT NOT NULL,
    date_string TEXT NOT NULL,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    cancelled INTEGER NOT NULL DEFAULT 0,
    last_pause_start_ms INTEGER,
    first_exit_ms INTEGER,
    first_exit_reliable INTEGER,
    original_json TEXT,
    manual_note_sealed TEXT,
    updated_at_ms INTEGER NOT NULL,
    pauses_json TEXT NOT NULL DEFAULT '[]',
    pauses_source TEXT NOT NULL DEFAULT 'RECORDED',
    breaks_clipped INTEGER NOT NULL DEFAULT 0,
    split_from_session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    cert_blockers_json TEXT NOT NULL DEFAULT '[]',
    recorded_timezone TEXT,
    hourly_rate_snapshot REAL,
    compliance_json TEXT,
    gps_async_json TEXT,
    arrived_at_ms INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_start ON sessions(declared_start_ms);
  CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(domain_status);

  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alias TEXT NOT NULL,
    address TEXT NOT NULL,
    client_name TEXT,
    notes TEXT,
    target_lat REAL,
    target_lon REAL,
    target_coords_enc TEXT,
    radius_m REAL,
    arrival_dwell_ms INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    created_at_ms INTEGER NOT NULL,
    archived_at_ms INTEGER
  );

  CREATE TABLE IF NOT EXISTS ledger_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES sessions(id) ON DELETE RESTRICT,
    prev_hash TEXT NOT NULL,
    hash TEXT NOT NULL UNIQUE,
    actor TEXT NOT NULL,
    intent TEXT NOT NULL,
    from_state TEXT,
    to_state TEXT,
    reason TEXT NOT NULL,
    timestamp_ms INTEGER NOT NULL,
    payload_json TEXT NOT NULL,
    integrity_class TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_ledger_session ON ledger_entries(session_id);

  -- Append-only: el ledger no admite UPDATE ni DELETE.
${LEDGER_APPEND_ONLY_TRIGGERS_SQL}
  CREATE TABLE IF NOT EXISTS spatial_facts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE RESTRICT,
    site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
    type TEXT NOT NULL,
    coords_sealed TEXT,
    accuracy_m REAL,
    source TEXT NOT NULL,
    reliable INTEGER NOT NULL,
    reason TEXT,
    battery REAL,
    timestamp_ms INTEGER NOT NULL,
    mocked INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_spatial_session ON spatial_facts(session_id, timestamp_ms);

  CREATE TABLE IF NOT EXISTS evidence_packs (
    id TEXT PRIMARY KEY NOT NULL,
    period_start INTEGER NOT NULL,
    period_end INTEGER NOT NULL,
    pack_hash TEXT NOT NULL,
    policy_id TEXT NOT NULL,
    manifest_json TEXT NOT NULL,
    statement_json TEXT NOT NULL,
    evidence_json TEXT NOT NULL,
    employee_pdf_uri TEXT,
    employer_pdf_uri TEXT,
    manifest_uri TEXT,
    created_at_ms INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS offline_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pack_id TEXT NOT NULL REFERENCES evidence_packs(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at_ms INTEGER NOT NULL,
    updated_at_ms INTEGER NOT NULL,
    idempotency_key TEXT,
    next_attempt_at_ms INTEGER
  );

  CREATE TABLE IF NOT EXISTS app_kv (
    key TEXT PRIMARY KEY NOT NULL,
    value_json TEXT NOT NULL,
    updated_at_ms INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    action_type TEXT,
    details TEXT,
    timestamp INTEGER
  );

  CREATE TABLE IF NOT EXISTS system_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER,
    timestamp_str TEXT,
    color TEXT,
    categoria TEXT,
    severidad TEXT,
    mensaje TEXT,
    metadata TEXT,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    event_type TEXT,
    trigger_source TEXT,
    reason TEXT,
    from_state TEXT,
    to_state TEXT,
    sync_status TEXT DEFAULT 'PENDING'
  );

  -- Filas que no caben en una foránea. Se conservan; no entran en la nómina.
  CREATE TABLE IF NOT EXISTS spatial_facts_orphans (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL,
    site_id INTEGER,
    type TEXT NOT NULL,
    coords_sealed TEXT,
    accuracy_m REAL,
    source TEXT NOT NULL,
    reliable INTEGER NOT NULL,
    reason TEXT,
    battery REAL,
    timestamp_ms INTEGER NOT NULL,
    orphan_reason TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS service_health (
    component TEXT PRIMARY KEY NOT NULL,
    last_heartbeat_ms INTEGER NOT NULL,
    updated_at_ms INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS offline_queue_orphans (
    id INTEGER PRIMARY KEY,
    pack_id TEXT NOT NULL,
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL,
    last_error TEXT,
    created_at_ms INTEGER NOT NULL,
    updated_at_ms INTEGER NOT NULL,
    idempotency_key TEXT,
    next_attempt_at_ms INTEGER,
    orphan_reason TEXT NOT NULL
  );
`;

/** Claves de app_kv. */
export const KV_KEYS = {
  SCHEMA_VERSION: "schema_version",
  INSTALL_EPOCH: "install_epoch",
  PROFILE: "settings.profile",
  COMPANY: "settings.company",
  DEVICE: "settings.device",
  HEARTBEAT: "runtime.heartbeat",
  /** Caché operativa de recuperación (solo pista; nunca fuente de verdad). */
  RUNTIME_SNAPSHOT: "runtime.snapshot",
  PENDING_EXIT: "runtime.pending_exit",
  EXIT_DECISION: "runtime.exit_decision",
  EXIT_REOPEN: "runtime.exit_reopen",
  AUTO_CLOSE_BANNER: "runtime.auto_close_banner",
  /** Sugerencia de traslado pendiente de confirmación humana (REM-04). */
  TRANSFER_SUGGESTION: "runtime.transfer_suggestion",
  LAST_SWEEP_DAY: "runtime.last_integrity_sweep_day",
  LAST_FIX: "runtime.last_fix",
  /** Heartbeat ya anotado como MONITORING_GAP, para no repetir el mismo hueco. */
  MONITORING_GAP_NOTE: "runtime.monitoring_gap_note",
  /** Jornada para la que ya se avisó de ubicación simulada. */
  MOCK_NOTICE: "runtime.mock_notice",
  /** Bitácora de geocerca sin coordenadas (diagnóstico en Salud). */
  GEOFENCE_DIAG: "runtime.geofence_diag",
  /** Última sonda de hora de red y las muestras que aún no confirman deriva. */
  CLOCK_PROBE: "runtime.clock_probe",
  /** Último estado operacional ya asentado (permisos, GPS, batería). Solo cambia al cambiar. */
  OPS_HEALTH: "runtime.ops_health",
  /** Anomalías ya asentadas, para no repetir la misma condición. */
  ANOMALY_LATCH: "runtime.anomaly_latch",
  /** Última integridad de dispositivo ya asentada (huella del resultado). */
  DEVICE_INTEGRITY: "runtime.device_integrity",
  /** Llegada automática en espera de dwell. No es la salida pendiente. */
  ARRIVAL_DWELL: "runtime.arrival_dwell",
  /** Última lectura buena dentro del sitio. */
  LAST_INSIDE: "runtime.last_inside",
  /** Cierre diferido mientras N08 pregunta el almuerzo. */
  LUNCH_CLOSE: "runtime.lunch_close",
  /** EXIT inicial de Android al re-registrar la geocerca de origen tras cancelar un traslado. */
  REREGISTER_EXIT_GUARD: "runtime.reregister_exit_guard",
  /** Día (YYYY-MM-DD) en que no debe salir el recordatorio. */
  SILENCE_DAY: "runtime.silence_day",
  /** N18 ya enviado para esta jornada. */
  STILL_GOING: "runtime.still_going",
  /** N06 ya enviado para un punto y un día. */
  OFFSITE_PROMPT: "runtime.offsite_prompt",
  /** Reinicio del teléfono ya anotado (bootAtMs). */
  BOOT_RESUME: "runtime.boot_resume",
  LAST_PACK_WEEK: "runtime.last_payroll_export_week",
  MUTEX_PREFIX: "mutex.",
  /** Migración única de pausas antiguas desde el ledger (spec v1.3 §5.3). */
  PAUSES_BACKFILL: "payroll.pauses_backfill.v1",
  /** FieldCrypto v1.3 §7: paso de datos con clave (coordenadas de destinos) completado. */
  CRYPTO_BACKFILL: "crypto.backfill.v3",
  /** FieldCrypto v1.3 §11 paso 5: barrido plain → enc completado. */
  CRYPTO_SWEEP: "crypto.sweep.v1",
  /** Última copia de seguridad creada en este teléfono (Ajustes). No viaja en la copia. */
  BACKUP_LAST: "backup.last_created",
  /** DT-09: historial acotado de copias confirmadas (sin secretos ni rutas). */
  BACKUP_HISTORY: "backup.history",
} as const;
