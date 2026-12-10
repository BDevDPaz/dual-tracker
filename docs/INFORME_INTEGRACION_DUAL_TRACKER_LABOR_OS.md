# Plan de Integración Transversal: Dual Tracker (Cliente) y Labor OS (Backend / Forense) — Arquitectura Pre-1.0.0-rc.1

**Fecha de corte:** 2026-12-10  
**Estado:** Versión oficial aprobada (**Pre-`1.0.0-rc.1`**). Sustituye al enfoque previo de diferir el backend a v2.0 (`DT-10`), dado que `1.0.0-rc.1` fue suspendida para integrar Labor OS antes de liberar la candidata.  
**Documento compañero:** `docs/GUIA_IMPLEMENTACION_DUAL_TRACKER_LABOR_OS.md` (sincronizado en Bloques A y B).

---

## 1. Contexto Ejecutivo, Identidad y Contradicción Documental a Resolver

### 1.1 Identidad separada de los proyectos
- **Dual Tracker (`BDevDPaz/dual-tracker`, paquete `com.bdevdpaz.dualtracker`)**: Aplicación móvil bilingüe (ES/EN) en React Native `0.81.5` / Expo `~54.0.35` / TypeScript `~5.9.2` con SQLite en modo `WAL`, cadena SHA-256 (`HashChain.ts`), firma Ed25519 en dispositivo (`packSignature.ts`, slot `dt.packsig.ed25519.v1`), cifrado AES-256-GCM (`FieldCryptoService.ts`) y motor de nómina en minutos enteros (`PayrollEngineService.ts`). Línea base verificada al 2026-12-08 (PR #141): `194/194 suites, 1388/1388 tests, 2/2 snapshots`.
- **Labor OS (`labor_os_verifiable_la_2026_2027.zip`, v2027.1)**: Backend FastAPI (`app_api.py`), esquema PostgreSQL/immudb *append-only* (`schema_append_only.sql`), auditoría pre-nómina LA 2026–2027 (`pre_payroll_audit_gate.py`), compuerta humana CPPA ADMT / SB 947 (`human_corroboration_gate.py`), sellado externo RFC 3161 + LTV (`tsa_ers_and_crypto_shred.py`), renovación longitudinal RFC 4998 (`ers_renewal_worker.py`), generador/verificador `ForensicDefenseBundle` (`build_bundle.py`, `verify_bundle.py`) e infraestructura WORM (`terraform/main.tf`). Línea base verificada: `19/19 tests pytest` en verde.

### 1.2 Contradicción documental detectada (Paso 0 obligatorio)
Al revisar el repositorio `dual-tracker`, se identifican tres puntos que hoy contradicen la directriz de integrar el backend **antes de `1.0.0-rc.1`**:
1. `AGENT.md` (§1) declara explícitamente fuera del alcance de `1.0.0-rc.1` el backend/portal remoto v2.0 (`DT-10`) y la autoridad externa de tiempo (TSA/RFC 3161).
2. `PROJECT_STATE.md` (§1) mantiene `DT-10` como pendiente post-RC1 y `docs/PORTAL_EMPLEADOR.md` / `docs/TANDA2.md` (casos T7–T8) asumen pruebas de RC1 sin portal real (`employerPortalEnabled = false`).
3. **Labor OS** cuenta con `README.md`, pero carece de `AGENT.md`, `PROJECT_STATE.md` y `CHANGELOG.md`.

**Acción obligatoria de Paso 0:** Actualizar `AGENT.md` y `PROJECT_STATE.md` en `dual-tracker` moviendo `DT-10` (ingesta de expedientes + TSA RFC 3161 + compuerta AB 1331 + pisos LA 2026–2027) dentro del alcance de `1.0.0-rc.1`, y crear `AGENT.md`, `PROJECT_STATE.md` y `CHANGELOG.md` en Labor OS.

---

## 2. Análisis Transversal: Matriz de Capacidades 1-a-1

| Capacidad | Dual Tracker (Cliente) | Labor OS (Backend / Forense) | Diagnóstico de Integración |
| :--- | :--- | :--- | :--- |
| **Inmutabilidad y Cadena de Hashes** | `HashChain.ts` (`GENESIS_HASH`, `sha256(prevHash + payloadJson)`), `LedgerEntry` con triggers SQLite | `schema_append_only.sql` (`enforce_append_only()`), `build_bundle.py` (Árbol de Merkle) | **Complementarios.** El teléfono garantiza integridad local; Labor OS consolida evidencia multi-dispositivo y pruebas Merkle. |
| **Firma y Sellado Probatorio** | `packSignature.ts` (`Ed25519` sobre `canonicalJson`), `EvidencePackService.ts` (`PACK_MANIFEST_VERSION = 6`) | `tsa_ers_and_crypto_shred.py` (RFC 3161 + OCSP/CRL LTV), `ers_renewal_worker.py` (RFC 4998 a 90 días), `verify_bundle.py` | **Complementarios.** Ed25519 prueba autoría del dispositivo (`PackTrustAnchor`); RFC 3161 prueba fecha cierta externa antes de `1.0.0-rc.1`. |
| **Reloj y Monotonicidad** | `TimeAuthorityService.ts` (hora de red HTTPS dual + `performance.now()`), `modules/device-uptime` (`elapsedRealtimeMs()`) | `EdgePunchEvent` (`device_monotonic_ns`, `device_wall_utc_ms`, `device_seq`) en `app_api.py` | **Compatible con adaptador.** Requiere convertir `elapsedRealtimeMs()` (ms) a ns y persistir `device_seq` (Bloque B). |
| **Integridad del Dispositivo** | `deviceIntegrity.ts` lee `expo-device` + `requireOptionalNativeModule("DeviceIntegrity")`; `modules/device-integrity/index.ts` es stub (`export {};`) | `PlatformAttestation` (`APPLE_APP_ATTEST` / `GOOGLE_PLAY_INTEGRITY`) en `EdgeBatchRequest` | **Diferible a Bloque B.** Para `1.0.0-rc.1` basta firma Ed25519 en llavero + `PackTrustAnchor`; la atestación de hardware entra con `/v1/edge/punches:batch` en GA `1.0.0`. |
| **Cálculo de Nómina y Reglas CA/LA** | `PayrollEngineService.ts` (minutos enteros), `caPremiums.ts` (LC 226.7/512, exenciones 360/720 min), `companyPolicy.ts` (`caDoubleTime: true`, `caSeventhDay: true`) | `PrePayrollAuditGate` (`VAL-01`–`VAL-07`: *Alvarado*, *Ferra*, pisos LA City `\$18.42`/LA County `\$18.47`/CHMWO `\$25.00`, 2027 `\$17.40`, SDI `1.3%`/`1.4%`, FICA `\$184,500`/`\$192,300`, FWW, BYOD LC § 2802) | **Crítico Pre-RC1 (Bloque A).** Dual Tracker calcula la base sin redondeo; debe sincronizar pisos LA 2026–2027 y elementos LC § 226(a) para pasar `PrePayrollAuditGate`. |
| **Privacidad Off-Duty y Cifrado** | `spatial.ts` (`SpatialFact`), `FieldCryptoService.ts` (AES-256-GCM), `retentionRules.ts` (`TRACE_PURGED`) | `chk_ab1331_off_duty_gate`, `ingest_edge_batch` (rechaza `422` si hay GPS off-duty), `tsa_ers_and_crypto_shred.py` (CCPA DEKs) | **Crítico Pre-RC1 en AB 1331 (Bloque A).** Dual Tracker debe suspender explícitamente GPS off-duty desde `1.0.0-rc.1`. |
| **Transporte y Portal** | `employerPortal.ts` (`POST` `{manifest, statement, evidence}`, `Idempotency-Key: packHash`, espera `2xx`/`409`), `OfflineQueueService.ts` | `app_api.py` (`POST /v1/edge/punches:batch` y endpoints DLSE `/v1/portal/*`) | **Puente Pre-RC1 (Bloque A).** Añadir `POST /v1/portal/packs:ingest` en `app_api.py` para recibir `PortalPostBody` sin romper `194/194` suites. |

---

## 3. Arquitectura Oficial Pre-`1.0.0-rc.1`: Bloque A vs. Bloque B

Para destrabar `1.0.0-rc.1` con mínimo riesgo de regresión y cumplimiento legal completo en campo, la integración se divide formalmente en dos bloques:

### 3.1 Bloque A — Crítico para Desbloquear `1.0.0-rc.1` (Obligatorio antes del Acta RC1)
1. **Paso A0 — Gobernanza**: Actualizar `AGENT.md` y `PROJECT_STATE.md` en `dual-tracker` y crear `AGENT.md`, `PROJECT_STATE.md` y `CHANGELOG.md` en Labor OS.
2. **Paso A1 — Puente de Expedientes (`POST /v1/portal/packs:ingest`)**: Implementar en `app_api.py` el receptor nativo de `PortalPostBody` (`employerPortal.ts`), validando `packHash`, firma `Ed25519`, ejecutando `PrePayrollAuditGate` y sellando con `Rfc3161TsaClient`. Aprovecha `OfflineQueueService.ts` tal como ya existe en Dual Tracker.
3. **Paso A2 — Compuerta AB 1331 en Cliente**: Garantizar en `spatial.ts` / `GeofenceRuntimeService` que durante `PAUSADA`, almuerzo, descanso y `CERRADA` se suspende la telemetría GPS (`AB1331_OFF_DUTY_TELEMETRY_SUSPENDED`) y nunca se registran ni exportan coordenadas off-duty.
4. **Paso A3 — Paridad Normativa LA 2026–2027 y LC § 226(a)**: Incorporar pisos salariales de LA City (`\$18.42/h`), LA County no incorporado (`\$18.47/h`), hoteles CHMWO (`\$25.00/h`), mínimo estatal 2027 (`\$17.40/h`), retención CA SDI (`1.3%`/`1.4%`) y los 9 elementos de LC § 226(a).
5. **Paso A4 — Validación de Campo RC1 contra Staging HTTPS**: Ampliar `docs/TANDA2.md` (T7–T8) y `docs/PRUEBAS_RC1.md` para verificar el envío real de expedientes desde el APK `preview` hacia Labor OS (`202` y `409` idempotente).

### 3.2 Bloque B — Endurecimiento Post-RC1 / GA (`1.0.0` Final)
1. **Canal granular `POST /v1/edge/punches:batch` + `modules/device-integrity` nativo**: Implementar `Google Play Integrity` (Android) y `Apple App Attest` (iOS) para emitir `PlatformAttestation`, junto con el adaptador `LedgerEntry -> EdgePunchEvent` con `device_seq` y `device_monotonic_ns`.
2. **Renovación longitudinal RFC 4998 (`ers_renewal_worker.py`)**: Worker a 90 días (no bloquea RC1 porque el primer vencimiento ocurre a los 90 días del primer sello).
3. **Vistas móviles del Portal DLSE y Corroboración Humana**: Pantallas móviles para § 226(b), § 1198.5, SB 513 y flujo `HumanCorroborationGate` (CPPA ADMT / SB 947), operables vía web/API de Labor OS mientras se cierra RC1.
4. **Infraestructura WORM de Producción**: Despliegue de `terraform/main.tf` (S3 Object Lock `COMPLIANCE` a 5 años + KMS FIPS) y purga CCPA coordinada (`TRACE_PURGED` + *crypto-shredding* DEK).
