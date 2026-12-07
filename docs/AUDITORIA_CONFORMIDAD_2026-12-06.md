# AUDITORÍA TÉCNICA DE CONFORMIDAD
## Dual Tracker - Rama `main`

**Fecha:** 2026-12-05

**Auditor:** Auditoría Técnica Automatizada (evidencia directa sobre código y tests)

**Repositorio:** `BDevDPaz/dual-tracker`

**Commit auditado:** `1fc9704` (sobre `b0b2176`, PR #108)

**Rama auditada:** `main`

**Versión reportada:** `1.0.0` (`1.0.0-rc.1`, `app.json:5`, `package.json:5`, `src/constants/app.ts:2`)

---

# OBJETIVO

Verificar si la implementación actual de Dual Tracker cumple realmente con su propósito fundamental:

> Convertir una jornada laboral en un expediente laboral verificable, autocontenido, trazable, resistente a disputas y verificable independientemente, sin depender de confianza en el trabajador, el empleador, servidores externos o los desarrolladores.

---

# JERARQUÍA DE REFERENCIA OBLIGATORIA

1. `AGENT.md`
2. `CHANGELOG.md`
3. `PROJECT_STATE.md`
4. Rama `main` (`1fc9704`)
5. Código fuente real
6. Tests automatizados

---

# CRITERIOS DE EVALUACIÓN

## Estado

- [ ] IMPLEMENTADO
- [x] PARCIALMENTE IMPLEMENTADO
- [ ] NO IMPLEMENTADO
- [ ] NO ENCONTRADO

## Evidencia requerida

### Archivos analizados

```text
- AGENT.md
- CHANGELOG.md
- PROJECT_STATE.md
- package.json
- src/services/persistence/schema.ts
- src/services/persistence/PersistenceService.ts
- src/services/persistence/OfflineQueueService.ts
- src/services/persistence/employerPortal.ts
- src/services/domain/IntegrityLedgerService.ts
- src/services/domain/sessionMachine.ts
- src/services/domain/dayLunch.ts
- src/services/domain/workSegments.ts
- src/services/domain/PayrollEngineService.ts
- src/services/domain/ExitPolicy.ts
- src/services/domain/sessionReplay.ts
- src/services/evidence/EvidencePackService.ts
- src/services/evidence/packSignature.ts
- src/services/evidence/TimeAuthorityService.ts
- src/services/evidence/reportPremium.ts
- src/services/runtime/monitoring/GeofenceRuntimeService.ts
- src/services/runtime/security/pinProvision.ts
- src/services/application/intentRouter.ts
```

### Componentes identificados

```text
- Motor de transiciones de jornada: transition() en src/services/domain/sessionMachine.ts
- Enrutador de intenciones: routeIntent() en src/services/application/intentRouter.ts
- Libro append-only y cadena SHA-256: IntegrityLedgerService en src/services/domain/IntegrityLedgerService.ts
- Persistencia SQLite WAL y triggers: PersistenceService y schema.ts (SCHEMA_VERSION = 12)
- Empaquetado y verificación criptográfica: EvidencePackService y packSignature.ts (@noble/ed25519)
- Autoridad de reloj local: TimeAuthorityService en src/services/evidence/TimeAuthorityService.ts
- Motor de nómina: PayrollEngineService en src/services/domain/PayrollEngineService.ts
- Supervisor y geocercas: RuntimeSupervisor y GeofenceRuntimeService
- Aprovisionamiento PIN: pinProvision.ts (formato DTPIN1. con Ed25519 y nonce)
```

### Flujo real encontrado

```text
UI / GeofenceRuntimeService -> routeIntent() (intentRouter.ts) -> SessionEngineService / transition() (sessionMachine.ts) -> transacción SQLite (PersistenceService) con INSERT en ledger_entries (hash encadenado SHA-256) y UPDATE de proyección en sessions -> EvidencePackService.sealPeriod() genera manifest SHA-256 (contentHash + packHash + firma Ed25519 opcional) y JSON/PDF espejo (reportPremium.ts) -> OfflineQueueService (deshabilitado por defecto).
```

### Evidencia en AGENT.md

```text
- AGENT.md:12 define el vocabulario de runtime (D3): RuntimeSupervisor, Recovery Layer, Health Layer, Monitoring Layer, Security Layer y Tasks.
- AGENT.md:20-29 exige cero suposiciones, verdad en el código sobre documentación y DoD verificable.
- AGENT.md:4-6 conserva placeholders sin rellenar ("[Nombre de la aplicación o sistema]", "[Versión o hito en curso]", etc.).
```

### Evidencia en CHANGELOG.md

```text
- CHANGELOG.md registra PRs #1–#108, manifiesto v6 (packHash + payrollTerms), esquema v11/v12, firma Ed25519, triggers append-only, Formalización Arquitectónica PRs 1–4 y Deuda Técnica DT-01..DT-09.
- Nota explícita en CHANGELOG.md:13: "Ninguna entrada está probada en un teléfono por esta revisión: el acta RC1 sigue vacía." (aunque PR #91 tiene APK ff865270 verificado en Android según PROJECT_STATE.md:8).
```

### Evidencia en PROJECT_STATE.md

```text
- PROJECT_STATE.md:8 reporta versión 1.0.0-rc.1, commit 3dcc6fe (tras PR #108), baseline 191/191 suites, 1366/1366 tests, 2/2 snapshots en Termux; 190/190 suites, 1356/1356 tests en VM sandbox (excluyendo audit2Fixes test 10 por npx --yes tsx offline).
- Pendientes abiertos declarados: DT-04 (asesoría legal), DT-10 (v2.0 con servidor) y acta de campo RC1 (docs/PRUEBAS_RC1.md).
```

### Evidencia en código

```text
- SQLite triggers BEFORE UPDATE y BEFORE DELETE en ledger_entries (schema.ts:86-92).
- SHA-256 encadenado en IntegrityLedgerService.append() y verifyLedgerEntries().
- Ed25519 opcional en packSignature.ts; si no hay llavero en SecureStore, sella como "unsigned-v1" (EvidencePackService.ts:502, 533, 723).
- TimeAuthorityService.now() retorna Date.now() (reloj del dispositivo, TimeAuthorityService.ts:85-86).
```

### Evidencia en tests

```text
- 191 suites totales en el repo (190/190 = 1356/1356 tests pasando en sandbox VM; audit2Fixes.2026-10-20.test.ts verificado 10/10 en Termux).
- Suites clave de integridad y evidencia: IntegrityLedgerService.test.ts, HashChain.test.ts, EvidencePackService.test.ts, packSignature.test.ts, payrollTermsFreeze.test.ts, ledgerIntegrity.test.ts, sessionMachine.test.ts, pr2UserFlow12_3.test.ts, pinProvision.test.ts, geofence.task.test.ts.
```

### Riesgos identificados

```text
1. TimeAuthorityService.now() depende de Date.now() del dispositivo sin sello TSA/RFC3161 externo.
2. EvidencePackService permite sellar packs sin firma Ed25519 ("unsigned-v1") cuando no hay clave en SecureStore.
3. contentHash no ata payload_json de ledger_entries (EvidencePackService.ts:486).
4. OfflineQueueService está deshabilitado por defecto (sin servidor v2.0), dejando custodia exclusivamente en el dispositivo del usuario.
5. Acta física RC1 en dispositivo (docs/PRUEBAS_RC1.md) sin completar para geocercas/notificaciones/batería en campo.
```

### Deuda técnica

```text
- DT-04: revisión legal pendiente del aviso B2 v4 (src/i18n/legal.ts TODO(legal)).
- DT-10: backend/servidor v2.0 para recepción HTTPS y verificación remota.
- TimeAuthorityService.ts:125 TODO(nativo) para monotonicidad con sueño en iOS/Android.
- PersistenceService.ts:1051 packPolicyForPeriod es código muerto declarado.
```

### Diferencias documentación vs implementación

```text
1. PROJECT_STATE.md:66 indica "Esquema SQLite v11", pero src/services/persistence/schema.ts:27 ya está en SCHEMA_VERSION = 12 (perfil ampliado).
2. AGENT.md:4-16 conserva texto plantilla con corchetes sin completar (solo la línea 12 fue poblada).
3. El objetivo declara verificación independiente sin confiar en el dispositivo/trabajador/empleador/desarrolladores, pero TimeAuthorityService.now() usa Date.now() local y el almacenamiento SQLite vive en el propio teléfono (controlado por root/ADB o reloj del sistema).
```

---

# PREGUNTA OBLIGATORIA

> La rama `main` (`1fc9704`) implementa mecanismos reales y verificables por tests para máquina de estados, libro append-only con triggers SQLite, cadena SHA-256, congelación de reglas de nómina (manifiesto v6), firmas Ed25519 y aprovisionamiento `DTPIN1.`; sin embargo, el propósito absoluto de no depender en ningún grado de confianza en el trabajador, el dispositivo o el SO no se cumple al 100 % porque el reloj autoritativo (`TimeAuthorityService.now()`) usa `Date.now()`, la firma Ed25519 degrada a `unsigned-v1` si falta el llavero, y no existe anclaje externo de tiempo ni verificación remota activa (`DT-10`).

---

# 1. FUENTE DE VERDAD

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] El teléfono es la única fuente de verdad.
- [x] No hay dependencia de servidores.
- [x] No hay sincronización obligatoria.
- [x] Ningún sistema externo puede reescribir hechos.
- [x] No existen canales ocultos de modificación.

## Pregunta crítica

> ¿Qué mecanismos impiden técnica y no conceptualmente que una fuente externa sobrescriba hechos históricos?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/persistence/schema.ts, src/services/persistence/PersistenceService.ts, src/services/persistence/OfflineQueueService.ts, src/services/persistence/employerPortal.ts.
- Evidencia:
  1. SQLite local (WAL) es la única base de datos operativa.
  2. OfflineQueueService.flush() (OfflineQueueService.ts:5-6, 39) no ejecuta fetch si la bandera de portal está apagada o no hay URL HTTPS; solo envía packs ya sellados (postSignedPack), nunca recibe ni muta estado entrante.
  3. ledger_entries tiene triggers BEFORE UPDATE y BEFORE DELETE (trg_ledger_no_update, trg_ledger_no_delete en schema.ts:86-92) que lanzan RAISE(ABORT).
- Tests: OfflineQueueService.test.ts, PersistenceService.test.ts, ledgerIntegrity.test.ts.
- Nota: Aunque no existe canal remoto que reescriba hechos, un usuario con acceso físico/root al SQLite fuera de la app o mediante restauración de copia (.dtbackup) dentro de una transacción puede reemplazar la base completa (schema.ts:81-84), quedando el reemplazo registrado con BACKUP_RESTORED.
```

---

# 2. INICIO DE JORNADA

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] La geocerca no crea jornadas.
- [x] La geocerca solo informa proximidad.
- [x] El registro manual queda identificado.
- [x] Configurar destinos no genera tiempo pagable.

## Pregunta crítica

> ¿Qué evento crea realmente una jornada según el código?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts, src/services/application/intentRouter.ts, src/services/runtime/monitoring/GeofenceRuntimeService.ts.
- Flujo real:
  - Únicamente el intent START_DAY (enrutado en routeIntent() de intentRouter.ts:74-75 hacia transition() case "START_DAY" en sessionMachine.ts:582) crea una SessionRecord nueva (en estado ESPERANDO o ACTIVA según destino/modo).
  - Las lecturas de geocerca solo registran spatial_facts (GeofenceRuntimeService.ts:414, 846) y despachan ARRIVAL_CONFIRMED o EXIT_DETECTED cuando ya existe una jornada abierta (open). Sin sesión abierta, ARRIVAL_CONFIRMED rechaza con NO_OPEN_SESSION.
  - Configurar o editar sitios (UPSERT_SITE, LOCATE_SITE en intentRouter.ts:336-368) no crea sesiones ni genera tiempo pagable.
- Tests: inicioJornada.blueprint.test.ts, geofence.task.test.ts, startDay.test.ts, siteGeocodeFailure.test.ts.
```

---

# 3. GEOCERCAS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Solo generan hechos.
- [x] No ejecutan decisiones laborales.
- [x] Registran precisión.
- [x] Manejan errores GPS.
- [x] Se destruyen correctamente.

## Pregunta crítica

> ¿Qué impide que una geocerca altere directamente el estado laboral?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/runtime/monitoring/GeofenceRuntimeService.ts, src/services/domain/ExitPolicy.ts, src/services/domain/sessionMachine.ts.
- Flujo real:
  - GeofenceRuntimeService no muta SQLite sessions directamente; registra SpatialFact (con accuracyM y flag mocked) vía SessionEngineService.recordSpatialFact() y únicamente despacha intenciones ARRIVAL_CONFIRMED, EXIT_DETECTED o GPS_ASYNC_ENTERED/RESOLVED con actor "GEOFENCE" a SessionEngineService.dispatch() -> sessionMachine.transition().
  - Las lecturas simuladas (fix.mocked === true) son rechazadas para confirmación (GeofenceRuntimeService.ts:205, 221, 232, 451, 1048).
  - El desarme/destrucción de geocercas usa Location.stopGeofencingAsync(GEOFENCE_TASK_NAME) (GeofenceRuntimeService.ts:685, 714).
- Tests: geofence.task.test.ts, geofenceH5.task.test.ts, geofencePolicy.test.ts, gpsAsyncState.test.ts, ExitPolicy.test.ts.
- Riesgo residual: Pendiente validación de campo en dispositivo real Android/iOS (acta docs/PRUEBAS_RC1.md vacía).
```

---

# 4. MÁQUINA DE ESTADOS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Estados existentes identificados.
- [x] Transiciones permitidas identificadas.
- [x] Transiciones prohibidas identificadas.
- [x] Validaciones identificadas.

## Pregunta crítica

> ¿Existe una máquina de estados formal o el comportamiento está distribuido en múltiples lugares?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivo central: src/services/domain/sessionMachine.ts (1283 líneas), función pura export function transition().
- Estados (SessionState): ESPERANDO, ACTIVA, PAUSA, ALMUERZO, SALIDA, TRASLADO, CERRADA (más domainStatus CUARENTENA en persistencia).
- Validaciones centralizadas: cada case en transition() valida estado previo (si no cumple devuelve reject("ILLEGAL_TRANSITION") o reject("NO_OPEN_SESSION")), orden temporal, solapamientos (OVERLAP), topes de 24h (MAX_24H), tiempos futuros (FUTURE_TIME) y notas obligatorias (NOTE_REQUIRED).
- ExitPolicy.ts (PR #80) extrajo funciones puras de evaluación de salida (confirmExitDecision, evaluateExpiredExit, classifyExpiredExitIntegrity) consumidas desde runtime antes de despachar a transition().
- Tests: sessionMachine.test.ts, pr2UserFlow12_3.test.ts, futureTime.test.ts, boundaryAudit.test.ts.
```

---

# 5. SALIDAS Y DECISIONES

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] La salida preserva la primera hora.
- [x] La salida no cierra automáticamente.
- [x] La salida abre una decisión.

## Pregunta crítica

> ¿Qué garantiza que la primera salida nunca sea reemplazada por eventos posteriores?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts:838-875, src/services/domain/ExitPolicy.ts, src/services/runtime/tasks/exitDecisionTimer.task.ts.
- Mecanismo en código:
  - En case "EXIT_DETECTED" (sessionMachine.ts:842): const firstExit = open.bookkeeping.firstExitAtMs ?? intent.fact.timestampMs; y firstExitReliable = open.bookkeeping.firstExitReliable ?? intent.fact.reliable.
  - Al usar ??, si ya existe una primera salida registrada en SALIDA, eventos posteriores no la sobrescriben.
  - EXIT_DETECTED transiciona a SALIDA (no a CERRADA) y emite el efecto SCHEDULE_EXIT_DECISION (sessionMachine.ts:858).
  - Si el trabajador elige STAY_WORKING, el ledger conserva el asiento EXIT_DETECTED original (sessionMachine.ts:868) y el registro vuelve a ACTIVA limpiando firstExitAtMs.
- Tests: confirmExit.test.ts, exitDecisionTimer.task.test.ts, geofenceH5.task.test.ts.
```

---

# 6. ALMUERZO

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Descuento único por día.
- [x] Sin dobles descuentos.
- [x] Recuperación ante errores.

## Pregunta crítica

> ¿Cómo puede demostrarse que jamás se descontará dos veces el mismo almuerzo?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/dayLunch.ts (136 líneas), src/services/domain/sessionMachine.ts:75, src/services/domain/PayrollEngineService.ts.
- Mecanismo en código:
  - payrollDayKey() (dayLunch.ts:36-41) normaliza la fecha de nómina según recordedTimeZone o zona de la empresa.
  - lunchOnDay() y lunchUsedOnDay() (dayLunch.ts:67-98) identifican la primera deducción calificable del día civil (por startAtMs y desempate por id).
  - withOneLunchPerDay() (dayLunch.ts:108-135) anula deducciones secundarias en sesiones posteriores del mismo dayKey (deductedMinutes: 0, taken: false).
  - En sessionMachine.ts:75, CLOSE_DAY no aplica segunda deducción ni LUNCH_START abre otro almuerzo si ya fue usado.
- Tests: dayLunch.test.ts, lunch.flow.test.ts, LunchModal.test.tsx, PayrollEngineService.test.ts.
```

---

# 7. TRASLADOS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Tramo pagado independiente.
- [x] Destino obligatorio.
- [x] Recuperación de traslados incompletos.

## Pregunta crítica

> ¿Qué evidencia demuestra que un traslado ocurrió realmente?

### Resultado

```text
Estado: IMPLEMENTADO (con dependencia de confianza en hechos GPS/manuales)
- Archivos: src/services/domain/TransitPolicyService.ts, src/services/domain/workSegments.ts, src/services/domain/sessionMachine.ts, src/services/domain/PayrollEngineService.ts.
- Evidencia:
  - El traslado crea un TransitSegment en transitSegments[] (y tramo TRANSIT / TRANSIT_CANCELLED en deriveWorkSegments() de workSegments.ts) con estado propio y cálculo en PayrollEngineService.
  - START_TRANSFER requiere destino y registra asiento en ledger_entries; TRANSFER_CANCEL marca el tramo como cancelado sin borrar el asiento.
  - En cierre con traslado abierto (D9, PR #73), closeRecord cierra el tramo al momento del cierre; en ediciones con recorte, clipTransits() y restoreClippedTransits() ajustan o restauran el tramo preservando original en ledgerExtra.
- Tests: TransitPolicyService.test.ts, workSegments.test.ts, fieldTransit20261020.test.ts, today.d9.flow.test.tsx, resolveSplit.test.ts.
- Riesgo: Un traslado iniciado manualmente sin destino geocodificado (sites.coordsMissing) o con GPS degradado se paga o clasifica según declaración/política, no prueba desplazamiento físico independiente si no hay fixes GPS confiables.
```

---

# 8. LIBRO APPEND-ONLY

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Sin UPDATE destructivos.
- [x] Sin DELETE de hechos.
- [x] Persistencia inmutable.

## Pregunta crítica

> ¿Qué impide modificar un hecho histórico ya registrado?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/persistence/schema.ts:85-92, src/services/persistence/PersistenceService.ts:770, src/services/domain/IntegrityLedgerService.ts.
- Mecanismo técnico:
  - En SQLite, ledger_entries tiene dos triggers activos:
    1. trg_ledger_no_update: BEFORE UPDATE ON ledger_entries -> RAISE(ABORT, 'ledger_entries es append-only')
    2. trg_ledger_no_delete: BEFORE DELETE ON ledger_entries -> RAISE(ABORT, 'ledger_entries es append-only')
  - Índice único idx_ledger_prev_hash impide bifurcaciones de cadena.
  - Excepción documentada: appBackup.ts al restaurar una copia .dtbackup ejecuta reemplazo total dentro de una única transacción SQLite donde quita y recrea los triggers antes del COMMIT (schema.ts:81-84).
  - Nota: La tabla sessions sí admite UPDATE (es proyección materializada editable, e.g. PersistenceService.ts:591), mientras ledger_entries permanece append-only.
- Tests: IntegrityLedgerService.test.ts, ledgerIntegrity.test.ts, audit2Fixes.2026-10-20.test.ts, appBackup.test.ts.
```

---

# 9. CADENA CRIPTOGRÁFICA

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Hash por evento.
- [x] Encadenamiento.
- [x] Verificación de integridad.

## Pregunta crítica

> ¿Qué ocurre si se altera un único evento intermedio?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/IntegrityLedgerService.ts, src/services/evidence/HashChain.ts, src/utils/canonicalJson.ts.
- Mecanismo:
  - Cada fila de ledger_entries guarda prev_hash (hash del asiento anterior) y hash = sha256Hex(canonicalJson(...)).
  - verifyLedgerEntries() (IntegrityLedgerService.ts:148) recorre toda la cadena recalculando el hash canónico de cada asiento y verificando entry.prevHash === prev.hash.
  - Si se altera un evento intermedio en SQLite (desactivando triggers externamente), el hash recalculado deja de coincidir con entry.hash y rompe la continuidad con el prev_hash del asiento siguiente; la verificación detecta ruptura y la UI bloquea/advierte (ACKNOWLEDGE_LEDGER_BREAK / EXPORT_LEDGER_INCIDENT).
- Tests: HashChain.test.ts, IntegrityLedgerService.test.ts, ledgerIntegrity.test.ts, ledgerPayloadV2.test.ts.
```

---

# 10. ENMIENDAS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Conservación del hecho original.
- [x] Justificación obligatoria.
- [x] Autor identificable.
- [x] Cuarentena.

## Pregunta crítica

> ¿Puede una corrección ocultar el hecho original?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts:1030-1089, 1160-1169; src/services/persistence/PersistenceService.ts:464; src/core/selectors/sessionAudit.ts.
- Mecanismo:
  - PATCH_SESSION exige nota justificativa (requiresAuditNote() -> reject("NOTE_REQUIRED")), conserva el snapshot inicial en bookkeeping.original (capturedAtMs, declaredStartAtMs, actualStartAtMs, endAtMs) y adjunta before y after exactos en out.ledgerExtra (sessionMachine.ts:1073-1086) dentro del nuevo asiento SESSION_PATCHED en ledger_entries.
  - Marca la jornada como integrityClass = "MANUAL" (manualNote obligatoria).
  - DELETE_SESSION (sessionMachine.ts:1161-1169) requiere sesión CERRADA, exige PIN/biometría en intentRouter.ts:319-321 si hay PIN admin, y realiza borrado lógico (isDeleted: true) dejando asiento SOFT_DELETE en el libro.
  - Sesiones con estado corrupto/desconocido pasan a domain_status = 'CUARENTENA' (PersistenceService.ts:464).
- Tests: editSession.flow.test.ts, deleteSessionGuard.test.ts, quarantineNotice.flow.test.ts, sessionAudit.test.ts, audit2Fixes.2026-10-20.test.ts (test 16).
```

---

# 11. CLASE DE INTEGRIDAD

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Válida.
- [x] Manual.
- [x] Automática.
- [x] Conflicto.

## Pregunta crítica

> ¿Qué reglas determinan realmente la clasificación?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts, src/services/domain/ExitPolicy.ts, src/services/domain/PayrollEngineService.ts:408-428.
- Clases reales (IntegrityClass): "VALID" | "MANUAL" | "AUTO" | "CONFLICT".
- Reglas verificadas:
  - VALID: flujo completo con pares GPS limpios sin degradación ni edición manual (ctx.cleanGpsPair && !ctx.degradedReason).
  - MANUAL: PATCH_SESSION, RESOLVE_MANUAL o confirmación/cierre manual que altera o sustituye evidencia GPS.
  - AUTO: cierre automático permitido por política (ej. AUTO_CLOSE_ABANDONMENT cuando exitDecisionExpiry === "AUTO_IF_CONFIRMED_OUTSIDE" && confirmedOutside && firstExitReliable en ExitPolicy.ts:77-78) o degradación no conflictiva.
  - CONFLICT: escalado por escalate() en sessionMachine.ts (inconsistencia GPS, expiración de decisión sin confirmación fuera, cruce de límites/degradación crítica) o resolución pendiente.
  - Certificabilidad: PayrollEngineService.ts:428 exige integrityClass !== "CONFLICT" && !(certificationBlockers.length).
- Tests: sessionMachine.test.ts, certBlockers.test.ts, ExitPolicy.test.ts, phase1Audit..phase4Audit.
```

---

# 12. CONFLICTOS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Duda → conflicto.
- [x] Persistencia de conflictos.
- [x] Trazabilidad.

## Pregunta crítica

> ¿Puede un conflicto desaparecer sin dejar evidencia?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts:113, 1172-1250; src/core/conflictDefer.ts; app/system/conflict.tsx.
- Mecanismo:
  - Cuando existe conflicto (integrityClass === "CONFLICT"), solo puede resolverse explícitamente mediante RESOLVE_KEEP_GPS, RESOLVE_MANUAL o RESOLVE_SPLIT.
  - Cada resolución genera un asiento nuevo en ledger_entries (CONFLICT_RESOLVED / RESOLVE_*) preservando el asiento previo que originó el conflicto y registrando la decisión/nota.
  - En routeIntent() y initialRoute.ts, un conflicto pendiente bloquea flujo normal o exige atención en app/system/conflict.tsx (confirmado con SlideToConfirm desde PR #92).
- Tests: deepLinkGate.conflict.test.tsx, pr2UserFlow12_3.test.ts (T30), resolveSplit.test.ts.
```

---

# 13. EVIDENCIA VS PAGO

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Variables que afectan pago.
- [x] Variables informativas.
- [x] GPS no afecta pago.
- [x] Cobertura no afecta pago.

## Pregunta crítica

> ¿Qué evidencia garantiza que la calidad GPS nunca altera el pago?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/PayrollEngineService.ts, src/services/domain/workSegments.ts, src/core/locationTrust.ts, src/core/monitoringCoverage.ts.
- Evidencia en código:
  - PayrollEngineService calcula minutos trabajados, OT, doble tiempo, primas de comida/descanso y bruto exclusivamente a partir de timestamps (declaredStartAtMs, actualStartAtMs, endAtMs), pauses[], lunch, workSegments y CompanyPolicy/payrollTerms.
  - No importa ni lee accuracyM, spatial_facts, mocked, locationTrust ni monitoringCoverage.
  - gpsAsync (DT-05) se almacena en bookkeeping.gpsAsync sin modificar SessionState, integrityClass ni los cálculos de PayrollEngineService (gpsAsyncState.test.ts).
  - Nota: integrityClass === "CONFLICT" bloquea la certificación del expediente estándar (certBlockers), mas no recorta los minutos de una sesión válida/manual/auto ya cerrada.
- Tests: PayrollEngineService.test.ts, gpsAsyncState.test.ts, workSegments.test.ts, caRules.test.ts.
```

---

# 14. CIERRE DE JORNADA

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Validaciones previas.
- [x] Estados incompletos.
- [x] Conflictos abiertos.

## Pregunta crítica

> ¿Qué condiciones impiden un cierre inválido?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/domain/sessionMachine.ts:885-1020, app/(tabs)/index.tsx, app/system/conflict.tsx.
- Condiciones verificadas en CLOSE_DAY:
  - Requiere jornada abierta (NO_OPEN_SESSION si no existe).
  - Rechaza cierres con tiempo futuro (FUTURE_TIME), fin <= inicio (INVALID_TIMES) o inconsistencias de almuerzo.
  - Pide confirmación por deslizamiento (SlideToConfirm) en UI para evitar cierres accidentales (PR #92).
  - Si la sesión queda en CONFLICT o huérfana (OrphanReviewCard), no se sella como certificada hasta resolver el conflicto o cerrar formalmente.
- Tests: closeDay.flow.test.ts, cancelDay.confirm.test.tsx, orphanSession.test.ts, today.d9.flow.test.tsx.
```

---

# 15. SELLADO SEMANAL

**Estado:** `IMPLEMENTADO` (con observación en firma opcional)

## Verificación

- [x] Construcción del sello.
- [x] Congelación de reglas.
- [x] Integridad posterior.

## Pregunta crítica

> ¿Puede recalcularse una semana con reglas distintas después del sellado?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/evidence/EvidencePackService.ts, src/services/domain/payrollTerms.ts, src/services/evidence/packSignature.ts.
- Mecanismo:
  - Manifiesto v6 (PACK_MANIFEST_VERSION = 6, PR #66) congela payrollTerms (overtimeMultiplier, transitionWeeklyThreshold, caDoubleTime, caSeventhDay) dentro de packHashBody() y computePackHash().
  - packBasisForPeriod() (PersistenceService.ts:1068) y termsForPeriod() (payrollTerms.ts) reutilizan los términos congelados del último pack del periodo al reemitir o recalcular vistas previas, evitando que cambios posteriores en Ajustes alteren el cálculo de una semana ya sellada.
  - verifyPack() (EvidencePackService.ts:634-725) recomputa statementHash, contentHash, packHash y verifica la firma Ed25519 si existe.
- Tests: payrollTermsFreeze.test.ts, EvidencePackService.test.ts, packSignature.test.ts, termsNotFrozen.flow.test.tsx, reportsPackCurrent.test.ts.
- Riesgos identificados:
  1. Packs antiguos v1–v5 no congelan payrollTerms en su manifiesto.
  2. Si el llavero Ed25519 en SecureStore no está listo, el sello prosigue marcado como "unsigned-v1" (PACK_UNSIGNED en packHash, EvidencePackService.ts:502, 533).
  3. contentHash no incluye payload_json del ledger (EvidencePackService.ts:486).
```

---

# 16. COMPROBANTE ESPEJO

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Mismo documento.
- [x] Misma evidencia.
- [x] Misma verificación.

## Pregunta crítica

> ¿Cómo se demuestra que trabajador y empleador poseen exactamente el mismo expediente?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/evidence/EvidencePackService.ts:7, src/services/evidence/reportPremium.ts:24, 449, 452, 736; src/services/evidence/qrSvg.ts.
- Mecanismo:
  - Ambos roles (EMPLOYEE_RECEIPT y EMPLOYER_DOSSIER en reportPremium.ts) consumen el mismo ReportInput y el mismo packHash.
  - El HTML/PDF renderiza textualmente packHash (reportPremium.ts:449) y el QR verificador (verificationQrSvg(input.manifest.packHash) en reportPremium.ts:452).
  - documentVersion, documentTheme y documentLocale quedan explícitamente excluidos de packHash y contentHash (CHANGELOG.md:96, reportPremium.ts:4).
  - SHARE_EMPLOYEE y SHARE_EMPLOYER validan en intentRouter.ts:391-405 con ShareNotLatestModal (D4) si existe un pack más reciente del mismo periodo.
- Tests: reportPremium.test.ts, shareNotLatest.test.ts, packTieBreak.test.ts, latestPackTieBreak.test.ts.
- Riesgo: El PDF en sí mismo es una representación visual; la verificación matemática se hace sobre el JSON del manifiesto/packHash y la firma Ed25519 (si está firmada).
```

---

# 17. APROVISIONAMIENTO DEL EMPLEADOR

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Códigos firmados.
- [x] Un solo uso.
- [x] Protección del PIN.

## Pregunta crítica

> ¿Cómo se detecta un código manipulado o reutilizado?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/runtime/security/pinProvision.ts, src/services/runtime/security/SecurityService.ts, src/services/runtime/security/pinHash.ts, scripts/provision-admin-pin.ts.
- Mecanismo:
  - Código en formato DTPIN1. + base64url(JSON) con firma Ed25519 (@noble/ed25519) sobre provisionMessage(body) canónico (pinProvision.ts:28, 86-115).
  - decodeProvisionCode() verifica firma Ed25519 contra la clave pública embebida (y clave anclada / huella employerKeyFingerprint). Cualquier alteración en salt, hash, kdf, exp o nonce invalida verify() -> CODE_INVALID.
  - assessProvisionCode() verifica expiración (exp < nowMs -> CODE_EXPIRED).
  - SecurityService persiste nonces consumidos para impedir reutilización (un solo uso) y aplica lockout por intentos fallidos de PIN (ADMIN_LOCKOUT) y TTL de desbloqueo.
- Tests: pinProvision.test.ts, pinHash.test.ts, pin.flow.test.ts, biometricAdmin.test.ts, audit2Fixes.2026-10-20.test.ts (test 10).
```

---

# 18. RECUPERACIÓN ANTE FALLOS

**Estado:** `IMPLEMENTADO` (con limitaciones inherentes al almacenamiento local y reloj)

## Verificación

- [x] Reinicios.
- [x] Cierres forzados.
- [x] Falta de almacenamiento.
- [x] Procesos terminados.

## Pregunta crítica

> ¿Qué evidencia puede perderse ante una interrupción inesperada?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/runtime/supervisor/RuntimeSupervisor.ts, src/services/runtime/recovery/monitoringRecovery.ts, src/services/runtime/recovery/bootResume.ts, src/services/persistence/SnapshotRepository.ts, src/services/persistence/schema.ts (WAL).
- Mecanismo:
  - SQLite opera en modo WAL y cada transición de dominio escribe sesión + asiento de ledger dentro de una transacción atómica.
  - RuntimeSupervisor ejecuta secuencialmente Recovery -> Reconciliation -> HealthCheck -> ResumeMonitoring al arrancar (boot.ts) y en el watchdog (sessionWatchdog.task.ts).
  - SnapshotRepository guarda pista operativa validada contra SQLite y caducidad HEARTBEAT_GAP_MS.
  - deviceOffGap.ts y bootResume.ts detectan huecos por apagado/reinicio mediante device-uptime.
- Tests: RuntimeSupervisor.test.ts, SnapshotRepository.test.ts, deviceOffGap.test.ts, bootExitReopen.test.ts, sessionWatchdog.task.test.ts.
- Riesgo: Eventos GPS en memoria que aún no hayan sido volcados a spatial_facts o ledger antes de un kill abrupto del SO se pierden; la falta de almacenamiento físico del SO impide nuevas escrituras SQLite sin mitigación externa.
```

---

# 19. DOCUMENTACIÓN VS IMPLEMENTACIÓN

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [ ] Documentado y ausente.
- [x] Implementado y no documentado.
- [x] Contradicciones.

## Pregunta crítica

> ¿Cuál es la diferencia real entre la visión declarada y la implementación actual?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Contradicciones / desfases verificados:
  1. PROJECT_STATE.md:66 afirma "Esquema SQLite v11", pero src/services/persistence/schema.ts:27 ya define SCHEMA_VERSION = 12.
  2. AGENT.md:4-16 conserva texto de plantilla sin rellenar ("[Nombre de la aplicación o sistema]", "[Versión o hito en curso]", etc.), salvo la línea 12 añadida en D3.
  3. La visión declarada ("sin depender de confianza en el trabajador, el empleador, servidores externos o los desarrolladores") contrasta con la implementación real en tres puntos técnicos:
     - TimeAuthorityService.now() retorna Date.now() (confianza en reloj del teléfono).
     - El servidor v2.0 (DT-10) y el portal HTTPS están apagados por defecto, por lo que no hay copia externa independiente.
     - La firma Ed25519 del pack permite fallback a "unsigned-v1" si el llavero SecureStore no está disponible.
  4. CHANGELOG.md:13 declara "ninguna entrada está probada en un teléfono", mientras PROJECT_STATE.md:8 reporta un APK Development Build (ff865270) verificado en Android para PR #91 (aunque el acta RC1 docs/PRUEBAS_RC1.md sigue vacía).
```

---

# 20. DEMOSTRABILIDAD DE LAS LEYES FUNDAMENTALES DEL SISTEMA

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Las leyes están identificadas.
- [x] Las fuentes están identificadas.
- [x] Las implementaciones están identificadas.
- [x] Existen pruebas.

## Matriz obligatoria

| Ley | Documento fuente | Implementación | Tests | Estado |
|------|------|------|------|------|
| El teléfono es la única fuente de verdad | PROJECT_STATE.md, CHANGELOG.md | schema.ts (SQLite WAL), OfflineQueueService.ts (apagado por defecto) | PersistenceService.test.ts, OfflineQueueService.test.ts | IMPLEMENTADO |
| La geocerca no crea jornadas ni decide | CHANGELOG.md (#36, #38), PROJECT_STATE.md | GeofenceRuntimeService.ts + sessionMachine.ts (START_DAY) | geofence.task.test.ts, inicioJornada.blueprint.test.ts | IMPLEMENTADO |
| Libro append-only sin borrado físico | PROJECT_STATE.md §3, CHANGELOG.md | schema.ts (trg_ledger_no_update, trg_ledger_no_delete), IntegrityLedgerService.ts | IntegrityLedgerService.test.ts, ledgerIntegrity.test.ts | IMPLEMENTADO |
| Enmiendas conservan original y exigen nota | PROJECT_STATE.md §3, CHANGELOG.md | sessionMachine.ts (PATCH_SESSION, original, ledgerExtra) | editSession.flow.test.ts, sessionAudit.test.ts | IMPLEMENTADO |
| Duda genera conflicto y bloquea certificación | PROJECT_STATE.md §3, CHANGELOG.md | sessionMachine.ts (CONFLICT), PayrollEngineService.ts:428 | certBlockers.test.ts, deepLinkGate.conflict.test.tsx | IMPLEMENTADO |
| Evidencia GPS no altera pago | PROJECT_STATE.md §3, CHANGELOG.md (DT-05) | PayrollEngineService.ts, workSegments.ts | PayrollEngineService.test.ts, gpsAsyncState.test.ts | IMPLEMENTADO |
| Sellado semanal inmutable con reglas congeladas | CHANGELOG.md (#66), PROJECT_STATE.md §3 | EvidencePackService.ts (v6), payrollTerms.ts, packSignature.ts | payrollTermsFreeze.test.ts, packSignature.test.ts | IMPLEMENTADO |
| Verificación independiente sin confiar en dispositivo/reloj | Visión / Solicitud de auditoría | TimeAuthorityService.ts (Date.now()), unsigned-v1 fallback | TimeAuthorityService.test.ts | PARCIALMENTE IMPLEMENTADO |

## Pregunta crítica

> ¿Qué leyes están declaradas pero no pueden demostrarse técnicamente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Todas las leyes operativas internas (máquina de estados, geocerca informativa, append-only, enmiendas, conflictos, nómina independiente del GPS, congelación de términos) están implementadas y demostradas por tests.
- NO puede demostrarse técnicamente la independencia absoluta de confianza en el dispositivo ni en el tiempo real: Date.now() puede ser manipulado desde los ajustes del sistema operativo antes de sellar (solo mitigado por detección heurística de drift/clockSample, sin TSA externo), y un dispositivo rooteado puede modificar SQLite fuera de la app o carecer de llavero Ed25519 (generando unsigned-v1).
```

---

# 21. CAPACIDAD DE RECONSTRUCCIÓN FORENSE

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Reconstrucción de jornadas.
- [x] Reconstrucción semanal.
- [x] Reconstrucción de correcciones.
- [x] Reconstrucción de conflictos.

## Pregunta crítica

> Si desaparece la base de datos operativa y solo queda el expediente sellado, ¿qué puede reconstruirse exactamente?

### Resultado

```text
Estado: IMPLEMENTADO
- Archivos: src/services/evidence/EvidencePackService.ts, src/services/domain/sessionReplay.ts, CHANGELOG.md (#22, #66).
- Qué se reconstruye solo con el expediente sellado (JSON + PDF):
  - Totales de nómina, tarifas congeladas, líneas de pago, horas regulares/OT/doble tiempo, primas de comida/descanso y payrollTerms congelados (v6).
  - Lista de jornadas incluidas, clases de integridad, tramos (WorkSegment / transitSegments), enmiendas (antes/después vía ledger exportado en v5+) y cadena de hashes (prevHash + payloadJson + hash).
- Qué NO está en el expediente sellado si desaparece SQLite:
  - Lecturas crudas continuas de GPS descartadas que no generaron asientos relevantes o que excedan lo incluido en el anexo, preferencias locales privadas y copias no incluidas en el periodo.
- Nota: sessionReplay.ts (compareSessionsToLedger) reconstruye sesiones directamente desde ledger_entries cuando existe la base local.
- Tests: EvidencePackService.test.ts, payrollTermsFreeze.test.ts, sessionAudit.test.ts.
```

---

# 22. DEFENSA ANTE DISPUTAS

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Evidencia del trabajador.
- [x] Evidencia del empleador.
- [x] Simetría de información.

## Pregunta crítica

> ¿Qué argumentos podrían utilizarse para impugnar el expediente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Evidencia de soporte: ambos reciben el mismo packHash y JSON/PDF espejo (reportPremium.ts), con cadena SHA-256 y firma Ed25519 (cuando existe llavero) y términos de nómina congelados (v6).
- Vectores reales de impugnación demostrables en el código:
  1. Ausencia de autoridad de tiempo externa (RFC3161 / servidor): TimeAuthorityService.now() usa Date.now() local.
  2. Packs sellados sin firma Ed25519 ("unsigned-v1") si faltó clave en SecureStore.
  3. Aviso legal B2 v4 aún con TODO(legal) pendiente de validación jurídica (DT-04, src/i18n/legal.ts).
  4. Sin envío automático a un servidor independiente (DT-10 desactivado por defecto), la custodia previa al compartido recae solo en el teléfono del trabajador.
  5. Sin pruebas físicas firmadas en docs/PRUEBAS_RC1.md para respaldar comportamiento de geocercas/batería en campo.
```

---

# 23. CADENA DE CUSTODIA DE LA EVIDENCIA

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Origen.
- [x] Secuencia.
- [x] Persistencia.
- [x] Trazabilidad.

## Pregunta crítica

> ¿Cómo demuestra el sistema que la evidencia presentada es exactamente la capturada originalmente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Dentro de la app y tras el sellado:
  - Cada transición genera un asiento en ledger_entries encadenado por prev_hash + sha256Hex(canonicalJson), protegido por triggers BEFORE UPDATE/DELETE.
  - Al sellar, EvidencePackService calcula statementHash, contentHash y packHash, y firma con Ed25519 (dt.packsig.ed25519.v1 en SecureStore).
- Brecha en la cadena de custodia:
  - contentHash no ata payload_json de los asientos (EvidencePackService.ts:486).
  - La captura inicial del tiempo proviene de Date.now() y de coordenadas reportadas por el SO sin atestación hardware (Play Integrity / SafetyNet no bloquean sellado ni firman cada lectura GPS).
```

---

# 24. RESISTENCIA A ERRORES HUMANOS

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Errores del trabajador.
- [x] Errores del empleador.
- [x] Mecanismos de mitigación.

## Pregunta crítica

> ¿Qué errores humanos pueden generar consecuencias económicas incorrectas?

### Resultado

```text
Estado: IMPLEMENTADO
- Mitigaciones implementadas en código:
  - SlideToConfirm en cancelación/cierre de jornada, sellado, resolución de conflictos, borrado y restauración de backup (PR #91, #92, #100).
  - Guardia PIN/biometría en edición de tarifa, parámetros sensibles de sitios (radio/dwell/traslado de punto), borrado de sesiones y desbloqueo admin (intentRouter.ts).
  - Un solo almuerzo descontado por día civil (dayLunch.ts) y congelación de tarifa por jornada (hourlyRateSnapshot) y reglas por periodo (payrollTerms v6).
  - Aviso ShareNotLatestModal (D4) al compartir un pack antiguo.
- Errores humanos que sí pueden alterar el resultado económico:
  - Olvidar cerrar o confirmar inicio/salida (aunque mitigado por temporizadores y auto-cierre/conflicto).
  - Declarar manualmente horas erróneas (queda registrado como MANUAL con nota, pero se paga según lo declarado si no hay conflicto).
  - Configurar mal las banderas de nómina CA o la tarifa antes de iniciar la jornada/sellar.
```

---

# 25. PUNTOS DE CONFIANZA OCULTOS

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Dependencias del reloj.
- [x] Dependencias del GPS.
- [x] Dependencias del SO.
- [x] Dependencias de librerías externas.

## Pregunta crítica

> ¿Qué componentes deben ser creídos porque no existe verificación independiente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
1. Reloj del dispositivo (Date.now() en TimeAuthorityService.ts:86): no hay verificación criptográfica contra servidor NTP firmado ni TSA.
2. Proveedor de ubicación del SO (expo-location): aunque se filtra loc.mocked === true, módulos root/Xposed que oculten mock locations no son detectables por software puro.
3. Sistema operativo y almacenamiento local (Android/iOS + expo-sqlite + expo-secure-store): se confía en el aislamiento del sandbox del SO.
4. Librerías criptográficas y de runtime (@noble/ed25519, @noble/hashes, @noble/ciphers, expo-*): se confía en su correcta implementación y ausencia de compromisos en dependencias.
```

---

# 26. SUPERFICIE DE MANIPULACIÓN

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Tiempo.
- [x] Fecha.
- [x] Ubicación.
- [x] Estados.
- [x] Expedientes.

## Pregunta crítica

> ¿Qué evidencias deja cada intento de manipulación?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Ubicación simulada (mocked: true): rechazada para confirmar llegada/salida y registrada como MOCK_LOCATION en hechos espaciales.
- Edición manual de horas/tiempos: obliga nota, marca MANUAL, guarda original y before/after en ledger_entries.
- Borrado de sesión: solo lógico (isDeleted: true), exige cierre previo + PIN admin, deja SOFT_DELETE en ledger.
- Manipulación directa de ledger_entries en SQLite: bloqueada por triggers mientras estén activos; si se desactivan externamente, verifyLedgerEntries() detecta ruptura en cadena SHA-256.
- Manipulación del expediente exportado: invalida statementHash, contentHash, packHash y/o firma Ed25519 en verifyPack().
- Brecha principal: Cambio de fecha/hora del sistema en el teléfono fuera de la app cuando la app está cerrada o antes de sellar (TimeAuthorityService.ts:134 comenta TODO(nativo) y PR #72 documenta que si el reloj retrocede, createdAtMs puede quedar menor que un sello previo).
```

---

# 27. INVARIANTES DEL SISTEMA

**Estado:** `IMPLEMENTADO`

## Verificación

- [x] Un hecho nunca desaparece.
- [x] Una jornada requiere creación.
- [x] Una corrección conserva el original.
- [x] Un conflicto no se vuelve válido silenciosamente.
- [x] Un expediente sellado nunca cambia.

## Pregunta crítica

> ¿Dónde y cómo se valida cada invariante fundamental?

### Resultado

```text
Estado: IMPLEMENTADO
1. "Un hecho nunca desaparece": triggers trg_ledger_no_update y trg_ledger_no_delete en schema.ts:86-92 + DELETE_SESSION es soft-delete en sessionMachine.ts:1167. Tests: IntegrityLedgerService.test.ts, ledgerIntegrity.test.ts.
2. "Una jornada requiere creación": solo START_DAY crea SessionRecord en sessionMachine.ts:582; ARRIVAL_CONFIRMED sin sesión devuelve NO_OPEN_SESSION. Tests: inicioJornada.blueprint.test.ts.
3. "Una corrección conserva el original": PATCH_SESSION preserva bookkeeping.original y escribe before/after en ledgerExtra (sessionMachine.ts:1041-1086). Tests: editSession.flow.test.ts.
4. "Un conflicto no se vuelve válido silenciosamente": salida de CONFLICT exige RESOLVE_KEEP_GPS / RESOLVE_MANUAL / RESOLVE_SPLIT con asiento nuevo (sessionMachine.ts:1172-1250). Tests: resolveSplit.test.ts, deepLinkGate.conflict.test.tsx.
5. "Un expediente sellado nunca cambia": EvidencePackService.sealPeriod() no sobrescribe packs existentes (crea nuevo id con nuevo sello/reissue) y verifyPack() verifica hashes/firma. Tests: EvidencePackService.test.ts, payrollTermsFreeze.test.ts.
```

---

# 28. COHERENCIA ENTRE FILOSOFÍA Y CÓDIGO

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Verificación

- [x] Principios identificados.
- [x] Implementación identificada.
- [x] Validaciones identificadas.
- [x] Tests identificados.

## Pregunta crítica

> ¿Qué principios fundacionales dependen actualmente de confianza y no de mecanismos verificables?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- Principios respaldados por código y tests: "La geocerca no decide", "Duda -> conflicto", "Libro append-only", "Evidencia sobre conveniencia", "GPS no afecta pago" y "Comprobante espejo".
- Principios que aún dependen de confianza:
  1. "Sin depender de confianza en el trabajador o el dispositivo en cuanto al tiempo": no hay autoridad externa de tiempo (solo Date.now() + heurísticas locales).
  2. "Verificable independientemente sin depender del teléfono": mientras no haya servidor v2.0 (DT-10) ni firma Ed25519 obligatoria (sin fallback unsigned-v1), la custodia previa y la prueba de tiempo dependen del dispositivo local.
```

---

# 29. MATRIZ DE AFIRMACIONES DEL PRODUCTO

## Objetivo

Verificar que cada afirmación fundamental del producto tenga respaldo verificable en el código.

## Matriz

| Afirmación | Fuente | Implementación | Tests | Estado |
|------------|----------|----------|----------|----------|
| El teléfono es la fuente de verdad | PROJECT_STATE.md, CHANGELOG.md | schema.ts (SQLite WAL), OfflineQueueService.ts (portal apagado) | PersistenceService.test.ts, OfflineQueueService.test.ts | IMPLEMENTADO |
| La geocerca no decide | CHANGELOG.md (#36, #38), PROJECT_STATE.md | GeofenceRuntimeService.ts + sessionMachine.ts (START_DAY / SALIDA) | geofence.task.test.ts, ExitPolicy.test.ts | IMPLEMENTADO |
| Evidencia sobre conveniencia | CHANGELOG.md (#92, DT-05, DT-06), PROJECT_STATE.md | sessionMachine.ts (SlideToConfirm, MANUAL, bloqueos) | certBlockers.test.ts, deleteSessionGuard.test.ts | IMPLEMENTADO |
| La duda genera conflicto | PROJECT_STATE.md §3, CHANGELOG.md | sessionMachine.ts (escalate, CONFLICT), ExitPolicy.ts | resolveSplit.test.ts, deepLinkGate.conflict.test.tsx | IMPLEMENTADO |
| Libro append-only | PROJECT_STATE.md §3, schema.ts | schema.ts:86-92 (triggers), IntegrityLedgerService.ts | IntegrityLedgerService.test.ts, HashChain.test.ts | IMPLEMENTADO |
| Expediente verificable | CHANGELOG.md (#15, #22, #66), PROJECT_STATE.md | EvidencePackService.ts, packSignature.ts, reportPremium.ts | EvidencePackService.test.ts, packSignature.test.ts, payrollTermsFreeze.test.ts | PARCIALMENTE IMPLEMENTADO (firma Ed25519 opcional unsigned-v1; reloj local Date.now()) |

## Pregunta crítica

> ¿Qué afirmaciones del producto aparecen en documentación o diseño pero no pueden demostrarse técnicamente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- La afirmación absoluta de "independencia total de confianza en el trabajador, dispositivo o SO" no es demostrable técnicamente hoy porque:
  (a) TimeAuthorityService.now() lee Date.now() del dispositivo.
  (b) EvidencePackService admite sellado "unsigned-v1" sin clave Ed25519.
  (c) No existe anclaje externo de tiempo ni respaldo remoto activo (DT-10).
```

---

# 30. MATRIZ DE DEPENDENCIAS DE CONFIANZA

## Objetivo

Identificar dónde aún existe confianza residual.

## Matriz

| Elemento | Verificable | Requiere confianza | Mitigación |
|-----------|-----------|-----------|-----------|
| Reloj del dispositivo | No externamente | Sí (Date.now() en TimeAuthorityService.ts:86) | Monotonicidad en memoria (performance.now()), clockSample y device-uptime local; sin TSA/RFC3161 |
| GPS | Parcial (accuracyM y flag mocked) | Sí (sensor del SO y spoofing no marcado como mocked) | Rechazo de fix.mocked, 3 strikes o extremeDeparture (1500 m) en ExitPolicy, gpsAsync (DT-05) |
| Android / iOS | Parcial (deviceIntegrity) | Sí (sandbox del SO, permisos, Doze/batería) | Modules nativos device-integrity y device-uptime + RuntimeSupervisor |
| Base de datos local | Sí en cadena SHA-256 (verifyLedgerEntries) | Parcial (acceso root externo al archivo SQLite) | Triggers BEFORE UPDATE/DELETE, WAL, cifraje de campos sensibles (AES-GCM) |
| Almacenamiento del dispositivo | No ante borrado/fallo físico | Sí (hardware y SecureStore) | Exportación manual cifrada .dtbackup (PR #55, DT-09) |
| Librerías externas | Verificable por código/tests | Sí (supply chain npm/Expo/@noble) | Lockfile package-lock.json y pruebas unitarias criptográficas |

## Pregunta crítica

> ¿Qué partes del modelo de evidencia siguen dependiendo de confianza externa?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- El tiempo real (reloj del SO), la integridad del entorno físico del teléfono (no root/emulador indetectable), la disponibilidad del almacenamiento local/SecureStore y el cumplimiento legal final del texto B2 (DT-04).
```

---

# 31. BRECHAS ENTRE VISIÓN E IMPLEMENTACIÓN

## Objetivo

Identificar diferencias entre:

- visión del producto;
- documentación;
- implementación real.

## Matriz

| Elemento | Visión | Implementación actual | Brecha |
|-----------|-----------|-----------|-----------|
| Autoridad de tiempo | Tiempo inmanipulable independiente del usuario | TimeAuthorityService.now() usa Date.now() del SO | Falta anclaje externo (TSA / servidor confiable) |
| Firma criptográfica obligatoria | Todo expediente firmado criptográficamente | packSignature.ts firma con Ed25519 si hay llavero; si no, sella como "unsigned-v1" | Fallback sin firma resta fuerza probatoria |
| Respaldo y sincronización v2.0 | Verificación/custodia sin depender de un solo teléfono | OfflineQueueService desactivado y sin URL por defecto (DT-10) | Custodia 100 % local hasta compartir el expediente |
| Validación en dispositivo real | Comportamiento verificado en campo | Suite Jest/Expo verde en sandbox/Termux; acta docs/PRUEBAS_RC1.md vacía | Falta completar acta física RC1 en Android/iOS |
| Validez jurídica B2 | Aviso legal listo para publicación | src/i18n/legal.ts v4 con TODO(legal) abierto (DT-04) | Falta dictamen de asesoría legal |
| Coherencia doc-código | PROJECT_STATE.md y AGENT.md exactos | PROJECT_STATE.md cita esquema v11 (código en v12); AGENT.md con placeholders | Sincronizar versión de esquema y limpiar plantilla AGENT.md |

## Pregunta crítica

> ¿Qué impide afirmar hoy que Dual Tracker cumple completamente su visión de producto?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO
- El núcleo de dominio, la trazabilidad append-only y la verificabilidad estructural de los expedientes están sólidamente implementados y probados en código, pero:
  1. No existe anclaje externo de tiempo (Date.now() es local).
  2. La firma Ed25519 admite degradación a unsigned-v1.
  3. Faltan las pruebas de campo firmadas en teléfono real (docs/PRUEBAS_RC1.md) y la revisión legal (DT-04).
```

---

---

# 32. PRUEBA DE ADVERSARIO

**Estado:** `PARCIALMENTE IMPLEMENTADO`

## Objetivo

Determinar si el sistema sigue produciendo evidencia confiable cuando un actor intenta manipularlo deliberadamente.

## Verificación

- [x] Cambio manual de hora del teléfono (`TimeAuthorityService.ts`, `clockSample.ts`, `sessionTimeGuard.ts` — mitigación heurística, vulnerable fuera de línea/sin muestra de red).
- [x] Cambio de zona horaria (`recorded_timezone` en `schema.ts:43`, `dayLunch.ts:40`, `dateUtils.ts`, `audit2Fixes.2026-10-20.test.ts` test 3).
- [x] Restauración de backup antiguo (`appBackup.ts`, `BACKUP_RESTORED`, `backupCodec.ts` — reemplazo total permitido con registro en ledger).
- [x] Uso de dispositivo rooteado (`DeviceIntegrityModule.kt`, `deviceIntegrityAssess.ts:65, 81` — detecta `CRITICAL`, pero no bloquea operación ni sellado).
- [x] Ubicación simulada (`GeofenceRuntimeService.ts:205, 221, 232, 451, 1048` — rechaza `fix.mocked === true` y registra `MOCK_LOCATION`).
- [x] Cierre forzado repetido (`RuntimeSupervisor.ts`, `monitoringRecovery.ts`, `deviceOffGap.ts`, `SnapshotRepository.ts` — recupera desde SQLite WAL y marca huecos).
- [x] Corrupción parcial de SQLite (`PersistenceService.ts:464`, `IntegrityLedgerService.ts:148` — pasa sesiones corruptas a `CUARENTENA` y `verifyLedgerEntries()` detecta cadena rota).
- [x] Eliminación de SecureStore (`keyStore.ts`, `FieldCryptoService.ts`, `keyLoss.test.ts`, `sealWarningsFor()` — marca pérdida de `kid`, deja notas/rastro ilegibles con advertencia y degrada sello a `unsigned-v1`).
- [x] Ausencia de clave Ed25519 (`EvidencePackService.ts:502, 533, 723`, `packSignature.ts:109` — sella como `"unsigned-v1"` con `PACK_UNSIGNED` en `packHash`).
- [x] Manipulación de expediente exportado (`EvidencePackService.ts:647-675` — `verifyPack()` detecta alteración en `STATEMENT_HASH`, `CONTENT_HASH`, `PACK_HASH`, `STATEMENT_PACK_HASH` o `SIGNATURE`).

## Pregunta crítica

> ¿Qué ataques o manipulaciones pueden alterar el resultado económico o probatorio sin dejar evidencia suficiente para detectarlos posteriormente?

### Resultado

```text
Estado: PARCIALMENTE IMPLEMENTADO

1. Cambio manual de hora del teléfono:
   - Mecanismo: TimeAuthorityService.now() retorna Date.now() (TimeAuthorityService.ts:85-86). sessionTimeGuard.ts bloquea tiempos futuros respecto al techo local/red (futureTime.test.ts) y clockSample.ts compara monotonicidad en memoria.
   - Riesgo de evasión: Si el atacante cambia la hora del teléfono antes de abrir la app (sin muestra de red reciente en clockSample) o atrasa/adelanta dentro de la ventana antes de cerrar/sellar, createdAtMs/timestamps se registran con la hora manipulada sin TSA externo (PR #72 ya documenta que retroceder el reloj produce createdAtMs < sello anterior).

2. Cambio de zona horaria:
   - Mecanismo: Cada sesión congela `recorded_timezone` (schema.ts:43) y `dayLunch.ts:40` + `payrollDisplay.ts` calculan sobre la zona registrada o corporativa (`withCorporateZone`), protegiendo el día civil ante viajes o cambios de zona del teléfono (audit2Fixes.2026-10-20.test.ts test 3).

3. Restauración de backup antiguo:
   - Mecanismo: `appBackup.ts` permite restaurar un `.dtbackup` cifrado reemplazando la base dentro de una transacción que desactiva/reactiva triggers de `ledger_entries` (schema.ts:81-84) y deja el asiento `BACKUP_RESTORED`.
   - Riesgo de evasión: Si un actor guarda un `.dtbackup` previo a un conflicto o enmienda y lo restaura después, el historial posterior desaparece del teléfono actual dejando únicamente el evento `BACKUP_RESTORED` (sin servidor v2.0 que conserve la rama previa).

4. Uso de dispositivo rooteado:
   - Mecanismo: `DeviceIntegrityModule.kt` + `assessDeviceIntegrity()` (`deviceIntegrityAssess.ts:65, 81`) marcan `rooted: true` (`CRITICAL`) en `deviceIntegrity` y dentro de `contentHash` (`EvidencePackService.ts:170`).
   - Riesgo de evasión: `deviceIntegrityAssess.ts:2` no bloquea jornada, pago ni sellado; un atacante con root puede modificar directamente el SQLite o falsificar sensores/hora antes de que la app lea o selle, o evadir heurísticas simples de rutas root.

5. Ubicación simulada:
   - Mecanismo: `GeofenceRuntimeService.ts:205, 221, 232, 451, 1048` rechaza `fix.mocked === true` para llegada/salida y registra `MOCK_LOCATION` en `spatial_facts`.
   - Riesgo de evasión: Spoofing a nivel de sistema/root que oculte la bandera `mocked` de Android no es detectable por software.

6. Cierre forzado repetido:
   - Mecanismo: SQLite WAL + transacciones atómicas + `RuntimeSupervisor` (`boot.ts`, `monitoringRecovery.ts`, `SnapshotRepository.ts`) + `deviceOffGap.ts`.
   - Evidencia: No permite alterar pagos ni corromper el ledger; eventos GPS en vuelo aún no persistidos pueden perderse, generando huecos trazables en rastro.

7. Corrupción parcial de SQLite:
   - Mecanismo: `PersistenceService.ts:464` aísla filas con estado inválido a `CUARENTENA`; `verifyLedgerEntries()` (`IntegrityLedgerService.ts:148`) detecta cualquier ruptura de hash/prev_hash y bloquea certificación.

8. Eliminación de SecureStore:
   - Mecanismo: `keyStore.ts` usa `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`. Si se borra la clave maestra (`keyLoss.test.ts`), los campos cifrados (notas/coordenadas) quedan ilegibles y `sealWarningsFor()` lo advierte al sellar; el pack sigue sellando sin firma Ed25519 si también se perdió `dt.packsig.ed25519.v1`.

9. Ausencia de clave Ed25519:
   - Mecanismo: `EvidencePackService.ts:502, 533, 723` y `packSignature.ts:109` degradan a `"unsigned-v1"` incluyendo `PACK_UNSIGNED` en `packHash`.
   - Riesgo de evasión: Un pack `"unsigned-v1"` conserva integridad interna (`packHash`), pero no prueba criptográficamente qué dispositivo/clave lo generó.

10. Manipulación de expediente exportado:
    - Mecanismo: `verifyPack()` (`EvidencePackService.ts:647-675`) valida `statementHash`, `contentHash`, `packHash`, `statement.packHash` y `signature` Ed25519. Cualquier alteración en JSON rompe la verificación (sin embargo, un PDF editado visualmente sin verificar contra el JSON/QR solo se detecta comparando su hash/QR contra el verificador).

Conclusión crítica de adversario:
Los ataques que SÍ pueden alterar el resultado económico o probatorio sin prueba externa irrefutable son: (a) manipular la hora del SO (`Date.now()`) sin conectividad/muestra de red previa al sellado, (b) spoofing GPS con ocultamiento de `mocked` en dispositivo rooteado, y (c) restaurar un `.dtbackup` anterior para descartar eventos locales posteriores (solo queda `BACKUP_RESTORED` local, sin copia remota en servidor v2.0).
```

---

# 33. PREGUNTAS COMPLEMENTARIAS DE AUDITORÍA

## 33.1 Construcción exacta de `contentHash` y exclusión de `payload_json`

**Pregunta:** ¿Dónde se construye exactamente `contentHash`, qué campos entran y cuáles quedan fuera?

### Resultado

```text
Archivo y función: `computeContentHash(statement, evidence)` en `src/services/evidence/EvidencePackService.ts:179-181`, que ejecuta `sha256Hex(canonicalJson(contentOf(statement, evidence)))` (`:158-177`).

Campos que ENTRAN en `contentHash`:
- `statement`: `{ ...statementForHash(statement), packHash: null }` (`:174`) — todo `PayrollStatement` excepto `sessionClasses` (`:153-155`) y fijando `packHash: null`.
- `evidence` (`:159-172`):
  - `ledgerEntryCount`: conteo de `evidence.ledgerHashes` con `e.sessionId !== null`.
  - `ledgerHashes`: arreglo filtrado (`sessionId !== null`).
  - `traces` y `conflicts`.
  - Campos condicionales según versión del resumen: `transitSegments`, `sessionSeals`, `locationTrust`, `deviceIntegrity`, `monitoringCoverage` y `sessionReplay`.

Campos que QUEDAN FUERA de `contentHash`:
- `payload_json` de `ledger_entries` (no forma parte de `evidence.ledgerHashes`; confirmado en `EvidencePackService.ts:486`).
- `statement.sessionClasses` (`statementForHash` `:153-155`) y el `packHash` definitivo (`:174`).
- `evidence.ledgerHeadHash` y `evidence.ledgerChainValid` (`:144-145`).
- Asientos sin `sessionId` (`e.sessionId === null`, p. ej. `PAYROLL_SEALED` previos, `:145-146, 159`).
- Envoltorio de `packHashBody` (`:190-218`): `packId`, `periodStart`, `periodEnd`, `sealedAtMs`, `policyId`, `sessionIds`, `statementHash`, `evidenceHash`, `certified`, `manifestVersion`, `sealWarnings`, `appVersion`, `versionCode`, `gitCommit`, `sessionTimeZones` y `payrollTerms`.
- Presentación y firma (fuera de ambos hashes): `files`, `signature`, `documentVersion`, `documentTheme` y `documentLocale`.
```

## 33.2 Flujo de restauración de backup (retiro y recreación de triggers)

**Pregunta:** La restauración puede retirar y recrear los triggers. Documentar detalladamente el flujo de restauración, qué conserva, qué invalida y qué evidencia genera.

### Resultado

```text
Archivos: `src/services/application/useCases/appBackup.ts` (`importAppBackup`, `:375-428`) y `src/services/persistence/backupStore.ts` (`replaceAllFromBackup`, `:164-211`).

Flujo real:
1. Precondiciones (`appBackup.ts:375-386`): token vigente de `previewBackupImport()`, `adminAllowed()` (PIN/biometría), `countOpenSessions() === 0` y `listOffline("PENDING").length === 0`. Captura `replacedHead` y `restoredHead`.
2. Transacción SQLite atómica (`PersistenceService.transaction`, `:388-416`):
   - `DROP TRIGGER IF EXISTS trg_ledger_no_update; DROP TRIGGER IF EXISTS trg_ledger_no_delete;` (`backupStore.ts:167`).
   - `DELETE FROM` en orden de claves foráneas sobre `offline_queue`, `offline_queue_orphans`, `spatial_facts_orphans`, `evidence_packs`, `spatial_facts`, `ledger_entries`, `sessions`, `sites` (`:169-171`).
   - Reinserción de las 5 tablas (`BACKUP_TABLES`), re-cifrando columnas sensibles con `FieldCryptoService.encrypt()` del dispositivo y re-enlazando `split_from_session_id` (`:172-194`).
   - Recreación inmediata de triggers con `LEDGER_APPEND_ONLY_TRIGGERS_SQL` (`:195`). Si algo falla, `ROLLBACK` devuelve los triggers y datos previos (`schema.ts:81-84`).
   - Limpieza de `RUNTIME_KEYS_TO_CLEAR` y `exit_decision.*` en `app_kv`, y restauración de `PROFILE`, `COMPANY` y `LAST_PACK_WEEK` (`:197-209`).
   - Inserción de `BACKUP_RESTORED` en `ledger_entries` dentro de la misma transacción (`appBackup.ts:390-411`).
3. Post-transacción (`:417-427`): `checkLedgerIntegrity("FULL")`, recarga de idioma/ajustes, `refreshMirror({ force: true })` y reprogramación de recordatorio diario.

Qué conserva:
- Las 5 tablas del `.dtbackup`, `PROFILE`, `COMPANY`, `LAST_PACK_WEEK`, y otras claves de `app_kv` fuera de las listas de limpieza.
- Rutas de PDFs/CSVs en `evidence_packs` solo si existen físicamente en el dispositivo (`withLocalArtifacts`, `:355-373`).

Qué invalida / elimina:
- Todas las filas previas en SQLite de las 8 tablas vaciadas (cualquier hecho local posterior a la fecha del backup desaparece de la base activa).
- Claves efímeras de runtime (`RUNTIME_KEYS_TO_CLEAR`, `exit_decision.*`).
- Referencias en `evidence_packs` a PDFs/CSVs ausentes en el almacenamiento actual (pasan a `null`).

Qué evidencia genera:
- Asiento `BACKUP_RESTORED` en `ledger_entries` (`actor: "USER"`, `reason: "BACKUP_RESTORE"`, `data: { backupCreatedAtMs, backupAppVersion, sessions, packs, ledgerEntries, restoredHead, replacedHead }`).
- Registro en `LoggingService` (`NARANJA` en éxito, `ROJO` en fallo) y auditoría `checkLedgerIntegrity("FULL")`.
```

## 33.3 Decisión de diseño para excluir `payload_json` de `contentHash`

**Pregunta:** ¿Cuál fue la decisión de diseño para excluir `payload_json` del cálculo de `contentHash`?

### Resultado

```text
Evidencia verificable en el código (`src/services/evidence/EvidencePackService.ts:141-181`, `:310`, `:485-495`):
- `contentHash` fue diseñado como huella determinista del "contenido sellable del periodo, sin campos volátiles por sello" (`:141-146`) para habilitar idempotencia (`previous.manifest.contentHash === contentHash`, `:64, 425, 492`) comparando el `PayrollStatement` (sin `sessionClasses` ni `packHash`) y el `EvidenceSummary` (`ledgerHashes`, `traces`, `conflicts`, etc.).
- `IntegrityLedgerService.summarize()` (`:310`) exporta en `ledgerHashes` los hashes (`hash`, `prevHash`, `sessionId`, `timestampMs`, `intent`) sin replicar el `payload_json` completo de `ledger_entries` (cuyo contenido ya está cubierto por el `hash` de cada asiento en `IntegrityLedgerService.append()`).
- El propio código reconoce expresamente esta separación en `:485-486`:
  `// Antes de reutilizar: un contentHash igual no absuelve una cadena rota.`
  `// contentHash no ata payload_json, así que el incidente manda.`
  Por ello `sealPeriod()` exige que `chain.valid && !ledgerIncident` se cumplan antes de reutilizar un pack por `contentHash`.
- Nota de auditoría: No existe en `AGENT.md`, `CHANGELOG.md` ni `PROJECT_STATE.md` un documento ADR adicional que amplíe esta motivación más allá de los comentarios verificables en `EvidencePackService.ts`.
```

## 33.4 Valor probatorio de `unsigned-v1` frente a `Ed25519`

**Pregunta:** ¿Un expediente `unsigned-v1` tiene exactamente el mismo valor probatorio esperado que un expediente firmado con Ed25519 o son categorías diferentes de evidencia?

### Resultado

```text
Son categorías diferentes de evidencia, definidas explícitamente en `PackVerification` (`src/services/evidence/EvidencePackService.ts:84-107`) y `verifyPack()` (`:654-725`):

1. Expediente firmado (`scheme: "Ed25519"`):
   - Incluye firma criptográfica (`signature` con `algorithm: "Ed25519"`, `publicKey`, `keyId`, `value`) sobre `signedMessage(body, packHash)` (`packSignature.ts:36-115`).
   - Permite verificar integridad del manifiesto Y autenticidad criptográfica de origen frente a una clave o huella externa (`PackTrustAnchor`, `identity: "device" | "anchor"`), o consistencia con la clave embebida (`identity: "unverified"` si no se aportó ancla externa, `:98`).

2. Expediente sin firma (`scheme: "unsigned-v1"`, `identity: "unsigned"`):
   - Aplica a packs heredados v1–v3 o a packs v4+ sellados cuando `canSignPacks()` es `false` (ausencia de llavero en `SecureStore`), caso en el que se agrega `PACK_UNSIGNED` a `sealWarnings` dentro de `packHash` (`:502-504, 533`).
   - Demuestra integridad estructural interna (`statementHash`, `contentHash`, `packHash`), pero carece de autenticidad criptográfica de origen ("unsigned: no hay firma que atribuir", `:100`), por lo que cualquiera que reconstruya el JSON puede producir un `packHash` válido sin clave privada.
   - Además (`:91-92`), un pack v4+ emitido originalmente con firma que llegue sin ella es rechazado (`SIGNATURE_MISSING`), nunca aceptado como `unsigned-v1`.
```


## 33.5 Tiempo absoluto vs. consistencia temporal interna

**Pregunta:** ¿Dual Tracker pretende demostrar tiempo absoluto o únicamente consistencia temporal interna?

### Resultado

```text
La implementación actual en `main` (`1fc9704`) únicamente demuestra **consistencia temporal interna**, no tiempo absoluto verificable del mundo físico.

Evidencia verificable en código y documentación:
1. Reloj autoritativo local (`src/services/evidence/TimeAuthorityService.ts:85-86`):
   - `TimeAuthorityService.now()` retorna `Date.now()` (reloj de pared del dispositivo).
   - No existe integración con autoridad de sellado de tiempo externa (TSA / RFC 3161) ni servidor de tiempo firmado.
2. Muestras de red heurísticas (`src/services/evidence/clockSample.ts:1-6`, `43-54`):
   - `clockDriftConfirmed()` compara la hora local contra muestras de red para anotar anomalías de deriva (`CLOCK_DRIFT`) en el ledger.
   - El propio diseño explícito establece (`clockSample.ts:3-6`): no bloquea si no hay red y, si la jornada tiene ubicación buena, la deriva es solo un aviso que no quita `VALID`.
3. Guardas de consistencia interna (`src/services/domain/sessionTimeGuard.ts`, `sessionMachine.ts`, `EvidencePackService.ts:478-482`):
   - Impiden `end <= start`, `OVERLAP`, `MAX_24H`, tiempos futuros sobre `TimeAuthorityService.futureCeiling()` (`FUTURE_TIME`) y sesiones que terminen después del sello (`SESSION_ENDS_AFTER_SEAL`).
   - Limitación documentada en `PROJECT_STATE.md:134`: si el reloj del teléfono retrocede, `createdAtMs` puede quedar menor que un sello previo.
```


## 33.6 Dependencias materiales residuales si se resolvieran DT-04, DT-10, `unsigned-v1` y anclaje externo de tiempo

**Pregunta:** Si mañana se resolvieran DT-04, DT-10, el fallback `unsigned-v1` y el anclaje externo de tiempo, ¿existiría alguna otra dependencia material de confianza que impidiera considerar a Dual Tracker un sistema de evidencia laboral verificable?

### Resultado

```text
Sí. Incluso resolviendo esos cuatro puntos, la evidencia en `main` (`1fc9704`) muestra cinco dependencias materiales de confianza inherentes a la arquitectura móvil:

1. Veracidad física de declaraciones manuales (`MANUAL` / `PATCH_SESSION` / `START_TRANSFER`):
   - La app prueba qué se declaró, quién lo editó y qué valor tenía antes (`before`/`after` en `sessionMachine.ts:1041-1088`), pero ninguna criptografía prueba la realidad física de una hora editada o un traslado declarado manualmente sin respaldo de GPS confiable.

2. Integridad del entorno móvil y del sensor GPS (`deviceIntegrityAssess.ts`, `GeofenceRuntimeService.ts`):
   - `assessDeviceIntegrity()` solo registra `rooted` (`CRITICAL`) / `emulator` (`HIGH`) como dato informativo sin bloquear jornada ni sellado (`deviceIntegrityAssess.ts:2`).
   - `GeofenceRuntimeService.ts` rechaza `fix.mocked === true`, pero no detecta spoofing de RF ni modificaciones root/kernel que oculten la bandera `mocked`, y no hay atestación hardware (Play Integrity / App Attest) vinculada a lecturas ni bloqueo automático.

3. Vinculación clave-persona (`packSignature.ts`, `keyStore.ts:27`, `EvidencePackService.ts:89-90`):
   - La clave Ed25519 vive en `SecureStore` con `requireAuthentication: false` (necesario para tareas en segundo plano) y, como advierte el propio `EvidencePackService.ts:90`, *"eso no identifica al firmante"*: prueba origen del llavero del dispositivo (si existe `PackTrustAnchor`), no identidad biométrica/humana del operador en cada evento.

4. Ejecución en segundo plano y persistencia previa a sincronización (`OfflineQueueService.ts`, SO móvil):
   - La captura continua de entradas, salidas y rastro depende de que Android/iOS no terminen el proceso ni restrinjan ubicación/batería antes de persistir el evento; hechos no sincronizados aún con el servidor pueden perderse o ser sustituidos localmente si se ejecuta `importAppBackup()` (`appBackup.ts`) antes de subirlos.

5. `contentHash` vs. `payload_json` (`EvidencePackService.ts:486`):
   - Mientras `contentHash` no ate directamente `payload_json`, la verificación de consistencia detallada de los payloads de `ledger_entries` sigue requiriendo conservar o exportar los asientos y correr `verifyLedgerEntries()`.

Conclusión sobre este punto: esas dependencias no invalidan a Dual Tracker como sistema de evidencia laboral verificable —ningún sistema móvil sin hardware dedicado puede probar presencia física absoluta frente a root/RF spoofing—, pero definen con precisión el límite entre **evidencia criptográfica verificable de integridad y custodia** y **confianza residual en el sensor/operador**.
```

# PREGUNTA FINAL DE AUDITORÍA

### Respuesta final

```text
1. Partes objetivamente verificables:
   - Máquina de estados centralizada (sessionMachine.ts) con validaciones estrictas de transición, tiempos futuros, solapamientos y notas obligatorias.
   - Libro append-only protegido por triggers SQLite (trg_ledger_no_update, trg_ledger_no_delete) y cadena SHA-256 (verifyLedgerEntries).
   - Congelación de términos de nómina en manifiesto v6 (payrollTermsFreeze), cálculo determinista de nómina independiente de calidad GPS y comprobante espejo con packHash/QR compartidos.
   - Aprovisionamiento PIN firmado con Ed25519 y nonce de un solo uso (DTPIN1.).
   - 191 suites de pruebas automatizadas en el repositorio (190/190 = 1356/1356 en sandbox VM; 10/10 audit2Fixes verificado en Termux).

2. Partes que siguen dependiendo de confianza:
   - Hora real de los eventos (TimeAuthorityService.now() retorna Date.now() del dispositivo).
   - Integridad física del teléfono y del SO (acceso root, almacenamiento local y disponibilidad de SecureStore).
   - Veracidad de traslados o ediciones declaradas manualmente cuando no hay señal GPS fiable.

3. Afirmaciones no demostradas completamente:
   - "Sin depender de confianza en el trabajador, el dispositivo o el SO": desmentida parcialmente por Date.now() y custodia exclusivamente local.
   - Comportamiento verificado en campo real de geocercas/batería/notificaciones (acta docs/PRUEBAS_RC1.md vacía).

4. Contradicciones entre visión/documentación e implementación:
   - PROJECT_STATE.md:66 reporta esquema SQLite v11 vs SCHEMA_VERSION = 12 en schema.ts:27.
   - AGENT.md conserva placeholders sin completar.
   - Vision "cero confianza" vs fallback unsigned-v1 y reloj local Date.now().

5. Riesgos que impiden conformidad total:
   - Reloj local manipulable, firma Ed25519 no obligatoria en ausencia de llavero, contentHash sin atar payload_json del ledger, falta de acta física RC1 y DT-04 pendiente.

6. Nivel de alineación:
   - Visión <-> Implementación: Alta en integridad estructural del libro y nómina; Media-Alta en veracidad física/temporal (por dependencia de reloj y SO local).
   - Documentación <-> Implementación: Alta (con desfase menor en número de esquema v11 vs v12 y plantilla AGENT.md).
   - Implementación <-> Pruebas automatizadas: Muy Alta (191 suites cubriendo dominio, aplicación, evidencia, seguridad y flujos UI).
```

---

# PREGUNTA DE CIERRE DE AUDITORÍA

### Respuesta definitiva

```text
Si un trabajador, empleador, auditor externo, autoridad laboral o juez recibiera únicamente el expediente sellado, su comprobante espejo y el verificador criptográfico:

- Hechos demostrables por sí mismos:
  1. Que ambos ejemplares (trabajador y empleador) son matemáticamente idénticos (mismo packHash y QR).
  2. Que ni los totales de nómina, ni las reglas de cálculo (v6), ni los datos incluidos en el manifiesto fueron alterados después del sellado (statementHash, contentHash, packHash y firma Ed25519 si está presente).
  3. Qué sesiones fueron VALID, MANUAL, AUTO o modificadas (before/after y notas en el anexo).

- Hechos que requieren confianza:
  1. Que el reloj del teléfono marcaba la hora civil real en el momento en que se capturaron los eventos (TimeAuthorityService usa Date.now()).
  2. Que el dispositivo no fue alterado a nivel de sistema/root antes del sellado.
  3. Que un expediente marcado como "unsigned-v1" proviene realmente del dispositivo esperado (si no tuvo firma Ed25519).

- Afirmaciones verificables independientemente:
  - Consistencia interna de cálculos de nómina respecto a las horas y reglas congeladas declaradas, y no alteración post-sello.

- Afirmaciones NO verificables independientemente sin evidencia externa:
  - Presencia física real del trabajador en el sitio si hubo intervención manual o sin atestación externa de tiempo/ubicación.
```

---

# PREGUNTA DEFINITIVA DE CONFORMIDAD

### Respuesta definitiva

```text
- Verificables independientemente (solo con expediente + comprobante espejo + verificador):
  - Paridad exacta trabajador/empleador (packHash).
  - Integridad de cálculos y reglas congeladas (v6) tras el sellado.
  - Integridad criptográfica del manifiesto y firma Ed25519 (cuando el pack está firmado).

- Requieren confiar en el sistema (app/código):
  - Correcta aplicación de triggers SQLite, redondeos/segmentos y no omisión de asientos antes de generar el pack (mitigado por código fuente auditable y tests).

- Requieren confiar en el trabajador:
  - No alterar el reloj del dispositivo (Date.now()) ni manipular el entorno físico del teléfono antes del sellado; veracidad en entradas manuales.

- Requieren confiar en el empleador:
  - Custodia de su clave privada de aprovisionamiento PIN y configuración honesta de políticas/tarifas en Ajustes.

- Requieren confiar en terceros (SO / Hardware / Librerías):
  - Android/iOS (expo-location, expo-secure-store, reloj del SO, ejecución en segundo plano) y librerías @noble/*.
```

---

# CONCLUSIÓN EJECUTIVA

## Estado General

- [ ] Conforme
- [x] Conforme con observaciones
- [ ] Parcialmente conforme
- [ ] No conforme

## Riesgos críticos

```text
1. TimeAuthorityService.now() depende de Date.now() del dispositivo sin sello de tiempo externo confiable (TSA/RFC3161).
2. EvidencePackService permite sellar packs como "unsigned-v1" cuando el llavero Ed25519 no está disponible.
3. contentHash no ata payload_json del ledger (EvidencePackService.ts:486).
4. Acta física RC1 en teléfono real (docs/PRUEBAS_RC1.md) sigue vacía y revisión legal B2 (DT-04) sigue pendiente.
```

## Brechas identificadas

```text
1. Ausencia de autoridad de tiempo externa y de servidor de respaldo activo (DT-10).
2. Desfase documental puntual: PROJECT_STATE.md:66 indica esquema v11 cuando schema.ts:27 ya está en SCHEMA_VERSION = 12; AGENT.md conserva secciones plantilla.
```

## Acciones recomendadas

```text
1. Completar el acta de pruebas en dispositivo real (docs/PRUEBAS_RC1.md) con el nuevo Development Build.
2. Cerrar DT-04 (revisión legal de src/i18n/legal.ts) antes de publicación.
3. Evaluar en v2.0 (DT-10) anclaje de timestamp externo (TSA / servidor) y exigir firma Ed25519 obligatoria para expedientes certificables.
4. Actualizar PROJECT_STATE.md:66 a SCHEMA_VERSION = 12 y completar/limpiar las líneas plantilla de AGENT.md.
```

## Veredicto del auditor

```text
Dual Tracker cumple con alta solidez de ingeniería su modelo interno de integridad (máquina de estados formal, libro append-only con triggers SQLite, cadena SHA-256, congelación de reglas de nómina v6, comprobante espejo y 191 suites de pruebas automatizadas). Se clasifica como CONFORME CON OBSERVACIONES porque, aunque el sistema es verificable contra alteraciones posteriores al registro/sellado y resiste errores humanos y manipulaciones básicas, sigue dependiendo residualmente del reloj local del dispositivo (Date.now()), de la integridad del sistema operativo móvil y de la firma Ed25519 opcional ("unsigned-v1") mientras no exista anclaje externo de tiempo ni backend v2.0.
```

---

# AUDITORÍA DE PERMISOS Y CAPACIDADES

> **Alcance de verificación:** Rama `main` (`1f8df24`), `app.json`, `app.config.ts`, `package.json`, `plugins/withDataExtractionRules.js`, `AndroidManifest.xml` e `Info.plist` generados vía `npx expo prebuild --no-install`, código fuente en `src/` y `app/`, y suites de tests automatizados.

## Matriz obligatoria

| Función | Permiso requerido | Declarado | Solicitado | Utilizado | Manejo de rechazo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Ubicación en primer plano (check-in / geocodificación / salud) | Android: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` · iOS: `NSLocationWhenInUseUsageDescription` | Sí (`app.json` + plugin `expo-location`) | Sí (`PermissionsHealthService.request("locationForeground")`, `PermissionsStep.tsx`) | Sí (`GeofenceRuntimeService.ts`, `reverseGeocode.ts`, `locateReadings.ts`) | Aborta geocerca (`FOREGROUND_DENIED`), permite fichaje manual y muestra tarjeta «Reparar» (`Linking.openSettings()`) | **Completo** |
| Ubicación en segundo plano y geocercas | Android: `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` · iOS: `NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes: location` | Sí (`app.json` + plugin `expo-location`) | Sí, secuencial tras foreground (`PermissionsHealthService.ts:165-167`) | Sí (`GeofenceRuntimeService.ts`, `ForegroundWorkService.ts`, `geofence.task.ts`, `breadcrumb.task.ts`) | FGS no arranca (`BACKGROUND_DENIED`); geocerca anota `BACKGROUND_NOT_ALWAYS`; revocación con jornada abierta dispara `INTEGRITY_DEGRADE` | **Completo** *(con `NSLocationAlwaysUsageDescription` genérico en inglés en `Info.plist`)* |
| Notificaciones locales y alertas críticas | Android: `POST_NOTIFICATIONS` · iOS: autorización nativa `UNUserNotificationCenter` | Sí (`app.json` + plugin `expo-notifications`) | Sí (`NotificationService.requestPermission()`, `PermissionsStep.tsx`) | Sí (`NotificationService.ts`) | Verifica `getPermission() === "granted"` antes de programar; si falla `notifyAutoClose`, cae a banner in-app (`KV_KEYS.AUTO_CLOSE_BANNER`) | **Completo** *(salvo bug menor de `sound: true` en `scheduleEarlyArrivalStartPrompt`)* |
| Vibración y háptica | Android: `VIBRATE` | Sí (`app.json` + `AndroidManifest.xml`) | No requiere prompt runtime | Sí (`NotificationService.ts` canal Android, `motion.ts` vía `expo-haptics`) | `motion.ts` envuelve llamadas en `safely()` y respeta `VibrationPref` / `reduceMotion` | **Parcial** *(en Android 8+, apagar vibración después de crear el canal no actualiza el canal existente)* |
| Tareas en segundo plano y recuperación tras reinicio | Android: `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` · iOS: `UIBackgroundModes: fetch, processing`, `BGTaskSchedulerPermittedIdentifiers` | Sí (`app.json` + `expo-background-task` + `expo-task-manager`) | No requiere prompt runtime | Sí (`TaskOrchestratorService.ts`, `bootResume.ts`, `monitoringRecovery.ts`) | Si `BackgroundTask` está `Restricted` lo registra en diagnóstico; si Android 12+ niega FGS en background anota `SERVICE_RECOVERY_FAILED` | **Completo** *(pendiente validar P-4 en dispositivo real)* |
| Exención de optimización de batería (Android) | Android: `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Sí (`app.json`) | No pide diálogo directo; abre ajustes del SO (`IGNORE_BATTERY_OPTIMIZATION_SETTINGS`) | Sí (`Battery.isBatteryOptimizationEnabledAsync()` en `PermissionsHealthService.ts:126` + `PermissionsStep.tsx`) | Muestra estado `"restricted"` y guía al usuario a Ajustes | **Completo** |
| Biometría en zona Admin | Android: `USE_BIOMETRIC`, `USE_FINGERPRINT` · iOS: `NSFaceIDUsageDescription` | Inyectado por módulo nativo (`expo-local-authentication`), no listado como plugin en `app.json` | Sí (`LocalAuthentication.authenticateAsync` en `SecurityService.ts:58`) | Sí (`SecurityService.ts`) | Comprueba `hasHardwareAsync` + `isEnrolledAsync`; si falla o rechaza (`disableDeviceFallback: true`), cae al flujo de PIN local | **Parcial** *(`NSFaceIDUsageDescription` queda genérico en inglés en `Info.plist`)* |
| Almacenamiento seguro / BD / Backups / Exportación | Sin permiso runtime en Android 10+ (sandbox app + Share Sheet); `AndroidManifest` hereda `READ/WRITE_EXTERNAL_STORAGE` | `expo-secure-store`, `expo-sqlite`, `allowBackup: false`, `withDataExtractionRules.js` | N/A | Sí (`keyStore.ts`, `PersistenceService`, `backupStore.ts`, `ReportService.ts`) | Si falla `SecureStore` → `FieldCryptoService` entra en `UNAVAILABLE` (`plain:v1:`, bloquea notas en cerradas); exportaciones usan `expo-sharing`/`expo-print`/`expo-mail-composer` | **Completo** *(aviso benigno de `expo-secure-store` en prebuild + permisos `EXTERNAL_STORAGE` heredados)* |

---

# 33. PERMISOS DE UBICACIÓN (CAPACIDADES)

## Verificación

- [x] Ubicación foreground.
- [x] Ubicación background.
- [x] Geocercas.
- [x] Precise location.
- [x] Manejo de permiso negado.
- [x] Manejo de permiso revocado.

**Evidencia:**
- Declarados en `app.json` (`ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`; iOS `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes: ["location", "fetch"]`).
- Solicitados secuencialmente (`PermissionsHealthService.request()` `:159-168`): exige foreground antes de background; distingue `denied` vs `blocked` (`canAskAgain`).
- Precisión exacta evaluada con `locationAccuracyOf()` (`PermissionsHealthService.ts:114`).
- Revocación de background con jornada abierta detectada en `PermissionsHealthService.refresh()` (`:146-147`) → `boot.ts:95-100` despacha `INTEGRITY_DEGRADE` (`BACKGROUND_PERMISSION_MISSING`) + `notifyImmediate()`.
- Hallazgo menor en `Info.plist`: `NSLocationAlwaysUsageDescription` queda con el texto genérico en inglés `"Allow $(PRODUCT_NAME) to access your location"`.
- Tests: `PermissionsHealthService.test.ts`, `PermissionsStep.test.tsx`, `pr2UserFlow12_3.test.ts`, `geofence.task.test.ts`, `geofenceH5.task.test.ts`, `buildConfig.test.ts`.

## Pregunta crítica

> ¿Qué funcionalidades dejan de operar cuando el usuario rechaza ubicación y cómo se informa al usuario?

```text
- Rechazo de foreground: dejan de operar las geocercas (GeofenceRuntimeService aborta con FOREGROUND_DENIED), detección automática de llegada/salida, rastro GPS (breadcrumb.task.ts), ForegroundWorkService, detección de ubicación simulada y reverseGeocode. El fichaje, pausas y cierre manuales siguen operando. Se informa en PermissionsStep y en Salud (app/system/health.tsx) con botón «Reparar» hacia Ajustes del SO.
- Rechazo de background (solo foreground concedido): no arranca ForegroundWorkService (BACKGROUND_DENIED) y las geocercas quedan degradadas en segundo plano (BACKGROUND_NOT_ALWAYS). Si es revocado con jornada abierta, se degrada a conflicto (BACKGROUND_PERMISSION_MISSING) y se notifica al usuario.
```

---

# 34. NOTIFICACIONES

## Verificación

- [x] Permiso declarado (`POST_NOTIFICATIONS` en `app.json` y `AndroidManifest.xml`).
- [x] Permiso solicitado (`NotificationService.requestPermission()` y `PermissionsStep.tsx`).
- [x] Permiso verificado antes de programar notificaciones (`NotificationService.getPermission() !== "granted"`).
- [x] Silenciar temporalmente funciona (`quietHoursEnabled`, `quietHoursStart`, `quietHoursEnd` vía `isInQuietHours()`).
- [x] Bloqueo completo del sistema operativo detectado (`"denied"` vs `"blocked"` en `PermissionsHealthService.ts` + fallback a `KV_KEYS.AUTO_CLOSE_BANNER` en `notifyAutoClose()`).

## Pregunta crítica

> ¿Qué procesos importantes dependen de notificaciones y qué ocurre si el usuario las desactiva permanentemente?

```text
Dependen de notificaciones: decisión de salida (EXIT_DECISION), recordatorio de salida (+10 min), cierre automático (notifyAutoClose), jornada huérfana (notifyOrphan), extensión de jornada (notifyExtendShift), fin de almuerzo, avisos de comida/descanso, inicio temprano, recordatorio diario, aviso de pérdida de permiso en background y la notificación persistente del ForegroundWorkService.

Si el usuario las desactiva permanentemente: los avisos no se muestran (sin lanzar error); el cierre automático cae a banner persistente in-app en Hoy (AUTO_CLOSE_BANNER); en SALIDA el usuario debe abrir la app para resolver o esperar el timer en memoria mientras el proceso siga vivo; y en Android la notificación del FGS queda oculta.
```

---

# 35. SONIDO Y VIBRACIÓN

## Verificación

- [x] Sonido configurable (`profile.soundEnabled` → `shouldPlaySound()`).
- [x] Vibración configurable (`profile.vibrationEnabled` → `VibrationPref` en `motion.ts` + `ensureChannels()`).
- [x] Persistencia de configuración (`SettingsService` + `Store`).
- [ ] Respeto de configuración del usuario *(incumplimiento parcial detectado abajo)*.

## Pregunta crítica

> ¿Existen eventos críticos que ignoran las preferencias de sonido o vibración?

```text
Sí:
1. NotificationService.scheduleEarlyArrivalStartPrompt() (NotificationService.ts:766) fija `sound: true` de forma literal, ignorando `soundEnabled === false` y `quietHours`.
2. En Android 8+, upsertChannel() (NotificationService.ts:202-227) solo borra y recrea NOTIFICATION_CHANNELS.DEFAULT cuando cambia el idioma del nombre del canal; desactivar `vibrationEnabled` después de la primera creación no modifica `enableVibrate` del canal ya registrado en el sistema operativo.
```

---

# 36. EJECUCIÓN EN SEGUNDO PLANO

## Verificación

- [x] Background tasks (`expo-background-task`, `TaskOrchestratorService.ts`, `BGTaskSchedulerPermittedIdentifiers`).
- [x] TaskManager (`geofence.task.ts`, `breadcrumb.task.ts`, `payrollExport.task.ts`, `integritySweep.task.ts`, `sessionWatchdog.task.ts`, `dailyReminder.task.ts`, `exitDecisionTimer.task.ts`).
- [x] Recuperación después de kill del proceso (`headless.ts` + `recoverMonitoring()` en `monitoringRecovery.ts`; `SERVICE_RECOVERY_FAILED` si Android 12+ niega FGS).
- [x] Recuperación después de reinicio de dispositivo (`RECEIVE_BOOT_COMPLETED` + `bootResume.ts` vía `uptimeMs` vs heartbeat → `BOOT_RESUME`).

## Pregunta crítica

> ¿Qué funciones dejan de operar cuando Android o iOS suspenden la aplicación?

```text
Dejan de operar los temporizadores JS en memoria (por ejemplo, la ventana de 15 min de auto-cierre en SALIDA), el muestreo continuo de breadcrumbs si el FGS fue terminado por Doze/OEM, y la detección inmediata hasta que el SO despierte una geocerca persistida o ejecute el worker periódico de WorkManager / BGTaskScheduler. En iOS no existe ForegroundWorkService permanente y la ejecución depende de deferredUpdates y eventos de ubicación del sistema.
```

---

# 37. ALMACENAMIENTO Y SEGURIDAD

## Verificación

- [x] SecureStore (`keyStore.ts`, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`).
- [x] SQLite (`expo-sqlite`, `SCHEMA_VERSION = 12`, WAL).
- [x] Backups (`.dtbackup` cifrado + `allowBackup: false` + `plugins/withDataExtractionRules.js` excluyendo todos los dominios en `cloud-backup` y `device-transfer`).
- [x] Exportaciones (`expo-print`, `expo-sharing`, `expo-mail-composer` en sandbox `documents/packs/<packId>/`).

*(Nota de build: `expo prebuild` emite el aviso benigno `Expo-secure-store tried to apply Android Auto Backup rules, but other backup rules are already present` porque `withDataExtractionRules.js` ya define `@xml/data_extraction_rules`.)*

## Pregunta crítica

> ¿Qué información crítica deja de estar disponible si falla el almacenamiento local?

```text
- Si falla SecureStore: FieldCryptoService queda UNAVAILABLE; no puede descifrar notas ni emergencyContact previos, cifra nuevos campos en degradado (plain:v1:), bloquea notas sobre sesiones cerradas (boot.ts:88-90) e impide verificar PIN admin o clave de empleador.
- Si falla SQLite: al ser 100% offline-first en V1.0.0, quedan inaccesibles jornadas, sitios, ledger de auditoría, historial, reportes y preferencias locales, salvo backups .dtbackup o packs exportados previamente.
```

---

# 38. CAPACIDADES DECLARADAS VS UTILIZADAS

## Verificación

- [x] Listar todos los permisos declarados.
- [x] Listar todos los permisos realmente utilizados.
- [x] Identificar permisos innecesarios.
- [x] Identificar permisos faltantes.

```text
Declarados en app.json (Android):
ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION, ACCESS_BACKGROUND_LOCATION, FOREGROUND_SERVICE, FOREGROUND_SERVICE_LOCATION, RECEIVE_BOOT_COMPLETED, VIBRATE, WAKE_LOCK, POST_NOTIFICATIONS, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS. Bloqueado: SYSTEM_ALERT_WINDOW (tools:node="remove").

Adicionales en AndroidManifest.xml generado:
INTERNET (geocodificación), USE_BIOMETRIC y USE_FINGERPRINT (expo-local-authentication), READ_EXTERNAL_STORAGE y WRITE_EXTERNAL_STORAGE (inyectados por plantilla/expo-file-system).

Innecesarios:
READ_EXTERNAL_STORAGE y WRITE_EXTERNAL_STORAGE (no requeridos por exportaciones ni backups; conservados por decisión explícita en PROJECT_STATE.md §6).

Faltantes / incompletos de configuración:
Falta declarar el plugin `expo-local-authentication` en app.json con `faceIDPermission` en español (actualmente `NSFaceIDUsageDescription` queda en inglés genérico en Info.plist) y localizar `NSLocationAlwaysUsageDescription`.
```

## Pregunta crítica

> ¿Existe alguna funcionalidad que dependa de un permiso no declarado o de una capacidad no configurada?

```text
No hay funcionalidades rotas en Android por falta de permiso en el manifiesto. El único faltante de configuración formal está en iOS (Info.plist): NSFaceIDUsageDescription y NSLocationAlwaysUsageDescription conservan textos genéricos en inglés.
```

---

# PREGUNTA FINAL OBLIGATORIA (PERMISOS Y CAPACIDADES)

```text
Resumen de cobertura por funcionalidad:
1. Fichaje manual, pausas y cierre (Today / SessionEngineService): sin permisos sensibles; completo y cubierto por tests.
2. Geocercas y rastro GPS (GeofenceRuntimeService, ForegroundWorkService, TraceRecorderService): completo en código y tests; pendiente acta física RC1 P-1..P-10.
3. Notificaciones locales (NotificationService): completo salvo `sound: true` fijo en scheduleEarlyArrivalStartPrompt (:766) y actualización de vibración en canal Android existente.
4. Recuperación en background y tras reinicio (TaskOrchestratorService, bootResume, monitoringRecovery): completo en código; pendiente prueba en teléfono real.
5. Salud del sistema (PermissionsHealthService, health.tsx): completo y cubierto por tests.
6. Zona Admin con PIN y Biometría (SecurityService): completo en Android; falta localizar `NSFaceIDUsageDescription` en app.json para iOS.
7. Cifrado, Backups .dtbackup y Exportaciones: completo y cubierto por tests (con permisos EXTERNAL_STORAGE heredados sin uso activo).
8. Auditoría y resolución de conflictos (conflict.tsx, SessionAuditView): pendiente menor de clave `audit.hideEvents` en i18n.
```

---

# AUDITORÍA DE PREFERENCIAS DEL USUARIO

> **Alcance de verificación:** Rama `main` (`1f8df24`), `AGENT.md`, `CHANGELOG.md`, `PROJECT_STATE.md`, código fuente real en `src/` y `app/`, y tests automatizados.

## Matriz obligatoria

| Preferencia | Dónde se guarda | Dónde se lee | Dónde se aplica | Se respeta siempre | Tests | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `soundEnabled` | `app_kv` (`KV_KEYS.PROFILE`) vía `SettingsService` | `NotificationService.ts:113` (`shouldPlaySound`), `:551` (`scheduleDailyReminder`) | `notifyImmediate`, `scheduleDailyReminder`, `scheduleLunchResume`, `scheduleExitReminder` | **No** (`scheduleEarlyArrivalStartPrompt` fuerza `sound: true`) | `SettingsService.test.ts`, `settings.worker.flow.test.tsx` | **Parcial (bug)** |
| `vibrationEnabled` | `app_kv` (`KV_KEYS.PROFILE`) | `SettingsService.ts:184,204`, `Store` (`index.ts:141,182`), `NotificationService.ts:216` | Háptica UI (`motion.ts:106-113`), canal Android `DEFAULT` (`ensureChannels`) | **No** (en Android 8+ no actualiza el canal si ya existía) | `motion.test.tsx`, `settings.worker.flow.test.tsx` | **Parcial (SO)** |
| `quietHoursEnabled`, `quietHoursStart`, `quietHoursEnd` | `app_kv` (`KV_KEYS.PROFILE`) | `NotificationService.ts:63-97` (`isInQuietHours`, `isQuietAtWallMinutes`) | `shouldPlaySound()`, `scheduleDailyReminder()` | **No** (`scheduleEarlyArrivalStartPrompt` fuerza `sound: true`) | `NotificationService.test.ts` | **Parcial (bug)** |
| `languagePreference` / `language` | `app_kv` (`KV_KEYS.PROFILE`) | `boot.ts:116-124,197`, `SettingsService.ts:159`, `intentRouter.ts:483` | `src/i18n/index.ts`, UI, PDFs, notificaciones | **Parcial** (faltan claves como `audit.hideEvents`, `audit.showAllEvents`, etc.) | `i18n.test.ts`, `settings.worker.flow.test.tsx` | **Parcial** |
| `theme` (`system`/`dark`/`light`) y `highContrast` | `app_kv` (`KV_KEYS.PROFILE`) | `ThemeContext.tsx:48-63` (`useStoredVisual`, `themeFor`) | Toda la UI vía `useTheme()` | **Sí** (`audit:theme` 0 hallazgos en `PROJECT_STATE.md`) | `settings.worker.flow.test.tsx` | **Completo** |
| `comprobanteTheme` (`light`/`dark`) | `app_kv` (`KV_KEYS.PROFILE`) | `EvidencePackService.ts:551`, `generateWeeklyPayroll.ts:144` | PDFs nuevos de expedientes/nómina | **Sí** | `SettingsService.test.ts`, `EvidencePackService.test.ts` | **Completo** |
| `emergencyContactName` / `emergencyContactPhone` | `app_kv` (`KV_KEYS.PROFILE` como `emergencyContactSealed`) | `SettingsService.ts:145-168` | Ficha/perfil del trabajador | **No en backup** (`backupStore.ts` no lo descifra/recifra) | `SettingsService.test.ts` | **Riesgo en backup** |
| `dailyReminderTime` y `workDays` | `app_kv` (`KV_KEYS.PROFILE`) | `NotificationService.ts:544-589` (`scheduleDailyReminder`) | Recordatorio diario de inicio | **Sí** | `NotificationService.test.ts` | **Completo** |
| `reduceMotion` (SO) | `AccessibilityInfo` del SO | `motion.ts:62-63` (`useMotionPreference`) | Animaciones (`SummaryCard`, `SlideToConfirm`, `useScreenRefresh`) y `haptics` | **Sí** | `motion.test.tsx` | **Completo** |
| `biometricAdminEnabled` | `app_kv` (`KV_KEYS.DEVICE`) | `intentRouter.ts:506`, `SecurityService.ts` | Desbloqueo zona Admin (PIN sigue de respaldo) | **Sí** *(no entra en `.dtbackup` por ser `DEVICE`)* | `biometricAdmin.test.ts`, `settings.admin.flow.test.tsx` | **Completo** |
| `backupRetentionCount` | `app_kv` (`KV_KEYS.DEVICE`) | `appBackup.ts:212` | Retención de `.dtbackup` en caché | **Sin UI** (`SettingsPatch.device` no lo expone) | `appBackup.test.ts` | **Solo contrato** |
| Políticas Admin (`traceMode`, `destinationLimit`, `traceRetentionDays`, `payrollLegalFlags`, `employerPortalEnabled`, etc.) | `app_kv` (`KV_KEYS.COMPANY`) | `SettingsService`, `SiteRegistryService`, `TraceRecorderService`, `PayrollEngineService`, `employerPortal.ts` | Motor de geocerca, rastro, nómina y portal | **Sí** | `settings.admin.flow.test.tsx`, `caRules.test.ts`, `policyValidation.test.ts` | **Completo** |

---

# 39. SONIDO

## Verificación

- [x] Existe configuración de sonido (`PersonProfile.soundEnabled`).
- [x] Se persiste correctamente (`KV_KEYS.PROFILE`).
- [x] Se restaura correctamente (`data.kv.profile`).
- [ ] Todas las notificaciones la respetan.
- [ ] Todos los recordatorios la respetan.
- [x] Todos los avisos críticos inmediatos (`notifyImmediate`) la respetan.
- [ ] No existen bypasses.

## Pregunta crítica

> Enumerar todas las rutas donde se emite sonido y demostrar si respetan o no la preferencia `soundEnabled`.

```text
1. notifyImmediate() (NotificationService.ts:614-618) -> shouldPlaySound() -> Respeta.
2. scheduleDailyReminder() (NotificationService.ts:551-589) -> profile.soundEnabled !== false -> Respeta.
3. scheduleLunchResume() (NotificationService.ts:785-794) -> shouldPlaySound() -> Respeta.
4. scheduleExitReminder() (NotificationService.ts:815-824) -> shouldPlaySound() -> Respeta.
5. scheduleEarlyArrivalStartPrompt() (NotificationService.ts:760-769) -> sound: true literal en línea 766 -> NO respeta soundEnabled.
```

---

# 40. VIBRACIÓN

## Verificación

- [x] Existe configuración de vibración (`PersonProfile.vibrationEnabled`).
- [x] Se persiste correctamente (`KV_KEYS.PROFILE`).
- [x] Se restaura correctamente (`data.kv.profile`).
- [ ] Se aplica a notificaciones *(solo al crear el canal por primera vez o al cambiar idioma)*.
- [x] Se aplica a háptica de UI (`VibrationPref.set()` → `motion.ts:106-113`).
- [ ] Se aplica a eventos críticos *(canal Android no se actualiza tras creación)*.
- [ ] No existen excepciones ocultas.

## Pregunta crítica

> Enumerar todos los lugares donde el sistema genera vibración y demostrar cuáles respetan o ignoran `vibrationEnabled`.

```text
- Háptica UI (src/components/ui/motion.ts:106-113): SlideToConfirm y StepperRow respetan vibrationEnabled en tiempo real.
- Canal Android DEFAULT (NotificationService.ts:202-227): upsertChannel() solo borra/recrea el canal si cambia el nombre traducido (idioma). En Android 8+, apagar vibrationEnabled después de crear el canal no cambia enableVibrate en el SO y las notificaciones siguen vibrando.
```

---

# 41. HORARIO DE SILENCIO (QUIET HOURS)

## Verificación

- [x] Existe configuración (`quietHoursEnabled`, `quietHoursStart`, `quietHoursEnd`).
- [x] Se persiste correctamente (`KV_KEYS.PROFILE`).
- [x] Se restaura correctamente (`data.kv.profile`).
- [ ] Todas las notificaciones la respetan.
- [ ] Todos los recordatorios la respetan.
- [ ] Todos los flujos automáticos la respetan.

## Pregunta crítica

> Enumerar todas las notificaciones programadas y demostrar cuáles respetan o ignoran `quietHours`.

```text
- scheduleDailyReminder() (:551): evalúa !isQuietAtWallMinutes() -> Respeta.
- notifyImmediate() (:614): evalúa shouldPlaySound() -> Respeta.
- scheduleLunchResume() (:791) y scheduleExitReminder() (:821): evalúan shouldPlaySound() al programar -> Respeta (al instante de programación).
- scheduleEarlyArrivalStartPrompt() (:766): fija sound: true literal -> Ignora quietHours.
```

---

# 42. IDIOMA

## Verificación

- [x] Idioma configurable (`"system" | "es" | "en"`).
- [x] Persistencia correcta (`KV_KEYS.PROFILE`).
- [x] Restauración correcta (`data.kv.profile`).
- [x] Aplicación global (`boot.ts:116-124, 197`).
- [ ] Mensajes de error traducidos *(existen claves faltantes)*.
- [x] Notificaciones traducidas (`applyPersistedLanguage()` + `ensureCategories()`).
- [ ] Pantallas de sistema traducidas *(claves literales en `SessionAuditView`, `Settings`, `Sites`)*.

## Pregunta crítica

> Identificar cadenas sin traducir, hardcodeadas o dependientes del idioma del dispositivo.

```text
- Claves usadas con t(...) en producción que faltan en src/i18n/es.ts y en.ts: audit.hideEvents, audit.showAllEvents (SessionAuditView.tsx:301), settings.adminPin, settings.weakPinWarning, sites.osLimitHint, sites.showMoreVisits, kv.lastFix.
- Textos en inglés genérico en Info.plist (iOS): NSFaceIDUsageDescription y NSLocationAlwaysUsageDescription.
```

---

# 43. TEMA VISUAL

## Verificación

- [x] Claro (`"light"`).
- [x] Oscuro (`"dark"`).
- [x] Automático (`"system"`).
- [x] Persistencia (`KV_KEYS.PROFILE.theme` + `highContrast`).
- [x] Restauración (`data.kv.profile`).

## Pregunta crítica

> Identificar pantallas, componentes o diálogos que no respetan la preferencia de tema.

```text
npm run audit:theme reporta 0 hallazgos de color estático en los 156 archivos fuente de UI. Toda la UI consume useTheme().colors desde ThemeContext.tsx. Únicamente registros antiguos sin profile.theme caen a "dark" por compatibilidad (SettingsService.ts:48, ThemeContext.tsx:38).
```

---

# 44. ACCESIBILIDAD

## Verificación

- [x] Reduce Motion (`useMotionPreference()` en `motion.ts:62-63`).
- [x] Tamaño de fuente (`responsiveLayout.test.tsx:66`, `Button.test.tsx:14` sin `maxFontSizeMultiplier`).
- [x] VoiceOver/TalkBack (`ToastContext.tsx:112-120` escucha `screenReaderChanged`).
- [ ] Contraste *(implementado, no verificado en dispositivo según `PROJECT_STATE.md:51`)*.
- [ ] Navegación por teclado *(no verificada)*.

## Pregunta crítica

> Identificar componentes que ignoran preferencias de accesibilidad.

```text
En código no hay componentes bloqueando maxFontSizeMultiplier ni ignorando reduceMotion en animaciones principales. La brecha documentada es de validación física en teléfono (contraste real y TalkBack/VoiceOver sin verificar en PROJECT_STATE.md:51).
```

---

# 45. PRIVACIDAD Y VISIBILIDAD

## Verificación

- [x] Mostrar u ocultar información sensible *(parcial: zona Admin bloqueada con PIN/biometría y cifrado en reposo, sin toggle para ocultar salarios/montos en pantalla)*.
- [x] Protección de datos en segundo plano (`allowBackup: false` + `withDataExtractionRules.js`).
- [ ] Bloqueo visual de datos sensibles *(no hay FLAG_SECURE / privacy screen en app switcher)*.

## Pregunta crítica

> ¿Existen datos sensibles visibles aunque el usuario haya configurado ocultarlos?

```text
No existe una preferencia de "ocultar montos/salarios" en pantalla ni difuminado en el selector de apps recientes; la tarifa y montos son visibles cuando la app está abierta, mientras que su edición requiere desbloquear la zona Admin.
```

---

# 46. PREFERENCIAS CRÍTICAS DE OPERACIÓN

## Verificación

- [x] Recordatorios (`dailyReminderTime`, `workDays`).
- [x] Monitoreo (`traceMode`, `arrivalDwellMs`, `exitDebounceMs`, `exitDecisionWindowMs`, `exitDecisionExpiry`).
- [x] Alertas (`soundEnabled`, `vibrationEnabled`, `quietHours*`, `SILENCE_DAY`).
- [x] Configuración de jornada (`dailyTargetMinutes`, `scheduledShiftStartHHmm`, `requireStartConfirmationOnArrival`, `calendarHistory`).
- [x] Configuración administrativa (`destinationLimit`, `traceRetentionDays`, `payrollLegalFlags`, `employerPortalEnabled`, `biometricAdminEnabled`).

## Pregunta crítica

> ¿Existe alguna preferencia configurable que en realidad no tenga efecto sobre el comportamiento del sistema?

```text
DevicePreferences.backupRetentionCount (settings.ts:167) se aplica en appBackup.ts:212 (default 5), pero SettingsPatch.device (settings.ts:184) no lo expone a la UI. El resto de preferencias editables en Ajustes sí están conectadas a lógica real.
```

---

# 47. CONSISTENCIA DE PREFERENCIAS

## Verificación

- [x] Sobrevive reinicio de aplicación.
- [x] Sobrevive reinicio de dispositivo.
- [x] Sobrevive actualización.
- [ ] Sobrevive restauración desde backup.

## Pregunta crítica

> ¿Qué preferencias pueden perderse, corromperse o volver a valores por defecto?

```text
1. emergencyContactName y emergencyContactPhone (KV_KEYS.PROFILE.emergencyContactSealed): backupStore.ts:116 y :225 copian KV_KEYS.PROFILE sin descifrar ni re-cifrar emergencyContactSealed (a diferencia de companyEmailSealed en KV_KEYS.COMPANY). Al restaurar .dtbackup en otro teléfono, el contacto de emergencia queda ilegible y se pierde.
2. KV_KEYS.DEVICE (biometricAdminEnabled, backupRetentionCount) no entra en .dtbackup y vuelve a defaults en dispositivo nuevo.
```

---

# 48. CUMPLIMIENTO DE PREFERENCIAS DEL USUARIO

## Verificación

- [x] Todas las preferencias configurables fueron auditadas.
- [x] Todas tienen persistencia verificable.
- [ ] Todas tienen pruebas automatizadas *(faltan tests para soundEnabled: false en early arrival y round-trip de emergencyContactSealed entre dispositivos en backupStore)*.
- [ ] Todas son respetadas por todos los flujos relacionados.

## Pregunta crítica

> Enumerar todas las preferencias cuyo comportamiento real no coincide completamente con lo que el usuario espera al configurarlas.

```text
1. soundEnabled (ignorada en scheduleEarlyArrivalStartPrompt).
2. quietHoursEnabled / Start / End (ignoradas en scheduleEarlyArrivalStartPrompt).
3. vibrationEnabled (no apaga vibración de notificaciones en canal Android ya creado).
4. emergencyContactName / emergencyContactPhone (se pierden al restaurar .dtbackup en otro dispositivo).
5. languagePreference (claves literales faltantes en i18n).
```

---

# PREGUNTA FINAL OBLIGATORIA (PREFERENCIAS DEL USUARIO)

```text
1. NotificationService.ts:766 -> scheduleEarlyArrivalStartPrompt() -> fija sound: true literal ignorando soundEnabled y quietHours (Severidad: Media). Corrección: usar await shouldPlaySound() y channelId: NOTIFICATION_CHANNELS.DEFAULT.
2. NotificationService.ts:202-227 -> upsertChannel() / ensureChannels() -> en Android 8+, desactivar vibrationEnabled tras crear el canal no modifica enableVibrate del canal existente (Severidad: Media). Corrección: separar canal vibrante/silencioso o recrear canal al cambiar vibrationEnabled.
3. backupStore.ts:116, 225 -> exportBackupData() / replaceAllFromBackup() -> no descifra ni re-cifra emergencyContactSealed de KV_KEYS.PROFILE, provocando pérdida del contacto de emergencia al restaurar en otro teléfono (Severidad: Alta). Corrección: aplicar el mismo flujo de descifrado/re-cifrado que companyEmailSealed.
4. SessionAuditView.tsx:301 y src/i18n/es.ts, en.ts -> claves audit.hideEvents, audit.showAllEvents, settings.adminPin, settings.weakPinWarning, sites.osLimitHint, sites.showMoreVisits y kv.lastFix ausentes (Severidad: Baja-Media). Corrección: añadir claves en es.ts/en.ts y validar referencias en i18n.test.ts.
5. settings.ts:167, 184 y appBackup.ts:212 -> backupRetentionCount existe en contrato/lógica sin control en UI (Severidad: Baja). Corrección: exponer en Ajustes o documentar como constante.
```

---

# FE DE ERRATAS Y ACTUALIZACIÓN DE AUDITORÍA (2026-12-06)

- **`contentHash` vs. `payload_json` (`EvidencePackService.ts:486`):** En la verificación directa contra `main` (`1f8df24`, manifiesto v6), se confirma que el comentario de `EvidencePackService.ts:486` (*"contentHash no ata payload_json"*) es legado anterior a v5. Desde el manifiesto v5, `IntegrityLedgerService.summarize()` (`:427-433`) exporta `{ id, sessionId, hash, prevHash, payloadJson }` en `evidence.ledgerHashes`, `contentOf()` lo incluye en `computeContentHash()` para los asientos con sesión (`sessionId !== null`), y `EvidencePackService.verify()` (`:682-696`) recomputa `chainHash(row.prevHash, row.payloadJson) === row.hash` de forma autocontenida sin requerir la base local. La guarda `!chain.valid || ledgerIncident` sigue siendo necesaria para cubrir la cadena global completa (incluidos asientos `sessionId === null`).
- **Docs sync ya cerrado (PR #109):** `PROJECT_STATE.md:66` (`SCHEMA_VERSION = 12`) y `AGENT.md` ya fueron corregidos en `main` tras la auditoría inicial.
