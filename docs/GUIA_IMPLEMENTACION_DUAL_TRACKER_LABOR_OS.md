# Guía Técnica de Implementación: Integración Dual Tracker ↔ Labor OS — Arquitectura Pre-1.0.0-rc.1

**Fecha de corte:** 2026-12-10  
**Estado:** Versión oficial aprobada (**Pre-`1.0.0-rc.1`**).  
**Documento padre:** `docs/INFORME_INTEGRACION_DUAL_TRACKER_LABOR_OS.md` (sincronizado en Bloques A y B).  
**Flujo obligatorio:** Toda modificación en `dual-tracker` sigue el flujo Termux/PR (`tsc --noEmit`, `jest --runInBand --watchman=false`, `npm run gm`).

---

## 1. Requisitos de Entorno y Línea Base

- **Cliente (`dual-tracker`)**: Expo SDK `~54.0.35`, React Native `0.81.5`, TypeScript `~5.9.2`, Jest `~29.7.0`. Verificación:
  - `NODE_OPTIONS="--max-old-space-size=2048" npx tsc --noEmit`
  - `NODE_OPTIONS="--max-old-space-size=2048" npx jest --runInBand --watchman=false`
  - `npm run gm` (`typecheck` + `lint` + `test:domain` + `expo-doctor`)
  - Línea base actual: `194/194 suites, 1388/1388 tests, 2/2 snapshots` (PR #141).
- **Backend / Forense (`labor_os`)**: Python 3.11+, FastAPI, Pydantic, `cryptography`, `asn1crypto`, `requests`, PostgreSQL/immudb. Verificación:
  - `python3 -m pytest -v` (línea base actual: `19 passed`).

---

## 2. Bloque A — Implementación Crítica Pre-`1.0.0-rc.1`

### 2.1 Paso A0: Gobernanza y Trazabilidad
1. En `dual-tracker`:
   - Editar `AGENT.md` (§1) para mover el portal remoto (`DT-10`), la TSA externa (RFC 3161) y la compuerta AB 1331 **dentro** del alcance de `1.0.0-rc.1`.
   - Editar `PROJECT_STATE.md` (§1) registrando la suspensión previa de `1.0.0-rc.1` y los criterios de salida integrados con Labor OS.
2. En `labor_os/`:
   - Crear `AGENT.md`, `PROJECT_STATE.md` y `CHANGELOG.md` documentando los 19 tests en verde y el nuevo endpoint `POST /v1/portal/packs:ingest`.

### 2.2 Paso A1: Puente de Expedientes (`POST /v1/portal/packs:ingest`) en `app_api.py`
Permite que `OfflineQueueService.ts` y `employerPortal.ts` envíen expedientes sellados (`PACK_MANIFEST_VERSION = 6`) sin alterar la máquina de estados del teléfono.

1. **Contrato HTTP compatible con `postSignedPack()` (`src/services/persistence/employerPortal.ts`)**:
   - **Entrada:** JSON `{ "manifest": PackManifest, "statement": PayrollStatement, "evidence": EvidenceSummary }` y cabecera `Idempotency-Key: manifest.packHash`.
   - **`202 Accepted`**: Expediente verificado, auditado y sellado con RFC 3161 (`OfflineQueueService` pasa a `SYNCED`).
   - **`409 Conflict`**: `packHash` ya existente en almacenamiento (`OfflineQueueService` pasa a `SYNCED` de forma idempotente).
   - **`422 Unprocessable Entity`**: `packHash` inválido o firma `Ed25519` fallida (`OfflineQueueService` marca `FAILED` definitivo sin reintento).
   - **`503 Service Unavailable`**: TSA externa caída (`OfflineQueueService` reintenta con backoff exponencial: base `30 s`, tope `6 h`, máx. `8` intentos según `src/config/provisional.ts`).
2. **Verificación Ed25519 y `packHash` en Python** (replicando `packHashBody()` y `signedMessage()` de `src/services/evidence/packSignature.ts` y `EvidencePackService.ts`):
   - Serializar el cuerpo de `packHash` con `json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False)` (equivalente a `canonicalJson()`).
   - Confirmar `sha256(canonical_body) == manifest["packHash"]`.
   - Para `manifestVersion >= 4` con `manifest["signature"]`: decodificar `publicKey` (32 bytes) y `value` (64 bytes) desde `base64url`, verificar `keyId == "ed25519:" + sha256(publicKey).hex()[:16]` y validar la firma sobre `canonical_json({**pack_hash_body, "packHash": manifest["packHash"]})` con `Ed25519PublicKey`.
   - Comprobar el anclaje de la `publicKey` o huella (`AB12-CD34-EF56-7890`) contra el dispositivo registrado del empleado.
3. **Ejecución automática de `PrePayrollAuditGate` y sellado RFC 3161**:
   - Mapear `PayrollStatement` y `evidence.sessionReplay` a `PayrollInput` + `ShiftInput[]` (`rounding_enabled = False`, `paid_minutes` vs `raw_minutes`, `MEAL_PREMIUM`, `REST_PREMIUM`, `nondiscretionaryBonusPerHour`).
   - Invocar `PrePayrollAuditGate().evaluate()` (`pre_payroll_audit_gate.py`) para generar el `PagaAuditDossier` (`VAL-01`–`VAL-07`).
   - Invocar `Rfc3161TsaClient.request_timestamp_with_ltv()` (`tsa_ers_and_crypto_shred.py`) sobre `packHash` y persistir el `tsr_der` + OCSP/CRL.

### 2.3 Paso A2: Compuerta AB 1331 en Cliente (`spatial.ts` / `GeofenceRuntimeService`)
1. Definir fases off-duty alineadas con `app_api.py`: `PAUSADA`, almuerzo (`LUNCH`), descanso (`REST`) y `CERRADA`.
2. Al entrar en cualquier fase off-duty, suspender `TraceRecorderService` y marcar el estado de privacidad `AB1331_OFF_DUTY_TELEMETRY_SUSPENDED`.
3. Garantizar que ningún `SpatialFact` ni `TracePoint` se capture o exporte con `lat`/`lon` no nulos mientras el trabajador esté off-duty.

### 2.4 Paso A3: Paridad Normativa LA 2026–2027 y LC § 226(a)
1. Exponer `GET /v1/rules/active?jurisdiction=LA_CITY` en `app_api.py` leyendo `rule_version_registry` (`schema_append_only.sql`).
2. Sincronizar en `PayrollEngineService` / `CompanyPolicy` las reglas vigentes según `pay_date >= 2027-01-01`:
   - Piso estatal CA: `\$16.90/h` (2026) → `\$17.40/h` (2027).
   - Pisos locales LA: `\$18.42/h` (LA City, >= 2 h/sem), `\$18.47/h` (LA County no incorporado, >= 2 h/sem), `\$25.00/h` (LA Hotel CHMWO).
   - Retención CA SDI: `1.3%` (2026) → `1.4%` (2027); tope FICA OASDI: `\$184,500` (2026) → `\$192,300` (2027).
3. Incluir en `PayrollStatement` / `PackManifest` la verificación de los 9 elementos de LC § 226(a) y el campo de reembolso BYOD LC § 2802 (`Cochran`).

### 2.5 Paso A4: Cierre del Acta RC1 contra Staging HTTPS
1. Actualizar `docs/TANDA2.md` (T7–T8) y `docs/PRUEBAS_RC1.md` añadiendo la prueba en dispositivo real contra la URL HTTPS de staging de Labor OS.
2. Verificar en el teléfono (`com.bdevdpaz.dualtracker`, `Versión 1.0.0 (RC1) · build N` con `N > 3`): sellado → `POST /v1/portal/packs:ingest` (`202`) → reenvío idempotente (`409` -> `SYNCED`) → `PrePayrollAuditGate` → `build_bundle.py` / `verify_bundle.py`.

---

## 3. Bloque B — Implementación Post-RC1 / GA (`1.0.0` Final)

1. **Canal Edge (`POST /v1/edge/punches:batch`) y `modules/device-integrity` nativo**:
   - Reemplazar el stub `modules/device-integrity/index.ts` (`export {};`) con bindings nativos Android (`Google Play Integrity`) e iOS (`Apple App Attest`) para poblar `PlatformAttestation` (manteniendo compatibilidad con `deviceIntegrity.ts`).
   - Implementar `edgeBatchAdapter.ts` mapeando `LedgerEntry` + `elapsedRealtimeMs() * 1_000_000` (`device_monotonic_ns`) + `device_seq` hacia `EdgeBatchRequest`.
2. **Renovación longitudinal RFC 4998 (`ers_renewal_worker.py`)**:
   - Ejecutar como tarea programada diaria para monitorear certificados TSA y renovar `ArchiveTimeStampChain` cada 90 días.
3. **Portal DLSE móvil y `HumanCorroborationGate`**:
   - Conectar vistas en la app para `/v1/portal/wage-statements/{employee_id}`, `/v1/portal/paper-election/{employee_id}` (LC § 226(b), costo `\$0.00`), `/v1/portal/records-request` (LC § 1198.5: 21/30/35 días) y `/v1/portal/personnel-file/{employee_id}` (SB 513).
4. **Infraestructura WORM y Purga CCPA**:
   - Aplicar `terraform/main.tf` (S3 Object Lock `COMPLIANCE` a 5 años + KMS FIPS) y enlazar `retentionRules.ts` (`TRACE_PURGED`) con el *crypto-shredding* de DEKs en `tsa_ers_and_crypto_shred.py`.
