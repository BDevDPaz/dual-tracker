# Deuda Técnica y Plan Post-RC1 — Dual Tracker V1.0.0

**Fecha:** 2026-12-14
**Base de referencia:** `main` en `f9480b1` (tras PR #141 `49662b7`, `e2c27f9` y `f9480b1`; `tsc` 0, `audit:theme` 0/164, `check:dates` 119/119; baseline completo en `49662b7`: **194/194 suites, 1388/1388 tests, 2/2 snapshots**)
**Origen:** confrontación de capacidades de la familia Track contra `dual-tracker@1.0.0`.
**Regla de alcance:** estos ítems no bloquean el acta RC1 en dispositivo (`docs/testing/PRUEBAS_RC1.md`) y se ejecutan en PRs independientes posteriores, sin alterar `packHash`, `contentHash` de packs ya sellados ni la puerta `npm run gm`.

---

## Resumen de deuda técnica priorizada

| ID | Ola | Ítem | Severidad / Impacto | Riesgo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DT-01** | Ola 1 | Tope de re-preguntas de permisos en el alta | Media — UX en Android | Bajo | Hecho (PR #82, `c52957c`) |
| **DT-02** | Ola 1 | Exportación CSV compatible con Excel ES/EN | Media — Usabilidad en nómina | Bajo | Hecho (PR #83, `2719bb9`) |
| **DT-03** | Ola 1 | Biometría opcional en zona administrativa | Baja — Comodidad con PIN de respaldo | Bajo-Medio (nativo) | Hecho (PR #84, `18a5dd6`; requiere dev build EAS) |
| **DT-04** | Ola 1 | Cierre legal (`TODO(legal)` y publicación en tiendas) | Alta — Bloqueante para release público | Bajo (contenido) | Hecho (`src/constants/app.ts`, `docs/privacy.html`, `docs/terms.html`) |
| **DT-05** | Ola 2 | Asincronía GPS explícita (`bookkeeping` + `LiveShiftPanel`) | Media — Trazabilidad de señal dudosa | Medio | Hecho (PR #85, `2d40b02`; validar en RC1) |
| **DT-06** | Ola 2 | Confirmación de inicio tras llegada temprana (optativa) | Media — Flexibilidad de turno | Medio | Hecho (PR #86, `1e262b2`; validar en RC1) |
| **DT-07** | Ola 2 | Umbral de salida inequívoca ampliado (`geofencePolicy`) | Media — Rapidez anti-rebote | Medio | Hecho (PR #87, `cb6136a`; calibrar `EXTREME_DEPARTURE_M` tras RC1) |
| **DT-08** | Ola 3 | Tramos homogéneos en nómina (`PayrollEngineService` + `sessionMachine`) | Media — Modelo de datos y auditoría | Medio-Alto | Hecho (PR #88, `84cd395`) |
| **DT-09** | Ola 3 | Historial y poda de copias `.dtbackup` (`BackupSection`) | Baja — Higiene de almacenamiento | Bajo | Hecho (PR #89, `0f3d40e`) |
| **DT-10** | Ola 4 | *Outbox* idempotente, auth rotativa y corrección admin remota (v2.0) | Alta — Solo si hay backend multi-rol | Alto | Planificado para v2.0 (PR-O4A–C) |

---

## Ola 1 — Cierres rápidos de producto y seguridad local

### DT-01 — Tope de re-preguntas de permisos (`PR-O1A`)

- **Brecha actual:** `PermissionsStep` permite reintentar indefinidamente el diálogo del SO cuando el permiso no queda `blocked`, sin un contador acotado por permiso.
- **Objetivo:** guardar un contador de intentos por permiso en `DevicePreferences` (`KV_KEYS.DEVICE`); al alcanzar el tope, ocultar el diálogo del sistema y dejar solo el acceso directo a Ajustes del SO.
- **Contratos y constantes:**
  - `src/config/provisional.ts`: definir `MAX_PERMISSION_PROMPTS = 2` (por permiso).
  - `src/core/contracts/settings.ts`: añadir `permissionPromptCounts?: Partial<Record<PermissionKey, number>>` (`"foreground" | "background" | "notifications" | "battery"`) en `DevicePreferences`.
- **Implementación:**
  - `src/utils/permissionChain.ts`: función pura `canPromptPermission(key, status, counts)` → devuelve `false` si `status === "blocked"` o `(counts[key] ?? 0) >= MAX_PERMISSION_PROMPTS`.
  - `src/services/application/intentRouter.ts` / `SettingsService.ts`: registrar el incremento al disparar la solicitud desde `PermissionsStep`.
  - `src/components/blocks/PermissionsStep.tsx` y `PermissionGuidancePanel.tsx`: cuando `canPromptPermission(...) === false`, mostrar únicamente el CTA «Ir a Ajustes» (`Linking.openSettings()` / `OPEN_OS_SETTINGS`).
- **Pruebas:**
  - `src/utils/__tests__/permissionChain.test.ts`: validar tope exacto e independencia por permiso.
  - `src/components/blocks/__tests__/PermissionsStep.test.tsx`: validar que al alcanzar el tope desaparece «Conceder» y permanece «Ir a Ajustes».

### DT-02 — Exportación CSV compatible con Excel ES/EN (`PR-O1B`)

- **Brecha actual:** Reportes genera PDF sin sello (`EXPORT_RANGE_PDF`), expediente PDF y manifiesto JSON, pero no ofrece `.csv` para hojas de cálculo locales.
- **Objetivo:** generar `.csv` (UTF-8 con BOM `\uFEFF`, separador `;` en ES / `,` en EN o configurable, fechas/horas en la zona corporativa) desde `ReportService` sin alterar `packHash` ni `contentHash`.
- **Contratos:**
  - `src/core/contracts/intents.ts`: añadir `EXPORT_RANGE_CSV` (`{ type: "EXPORT_RANGE_CSV"; startDate: string; endDate: string }`) a `ViewIntent`.
- **Implementación:**
  - `src/services/evidence/reportCsv.ts`: función pura `buildPayrollRangeCsv(preview, sessions, opts: { locale: "es" | "en"; delimiter?: "," | ";" })` con escape RFC 4180 (comillas dobles, saltos de línea y prefijo `'` ante `=`, `+`, `-`, `@` para evitar inyección de fórmulas en Excel).
  - Columnas: `fecha`, `session_id`, `destino`, `entrada`, `salida`, `pausas_min`, `almuerzo_min`, `traslado_min`, `horas_regulares`, `horas_extra`, `doble_tiempo`, `importe_estimado`, `integridad`, `estado_nota`.
  - `src/services/evidence/ReportService.ts`: `exportRangeCsv(...)` escribe en `FileSystem.cacheDirectory` con `safeFileName` y comparte vía `Sharing.shareAsync` (`mimeType: "text/csv"`).
  - `src/services/application/intentRouter.ts`: atender `EXPORT_RANGE_CSV` en solo lectura (sin asientos en el ledger).
  - `app/(tabs)/reports.tsx` y `src/i18n/{es,en}.ts`: botón secundario «Exportar CSV» junto a «Generar PDF».
- **Pruebas:**
  - `src/services/evidence/__tests__/reportCsv.test.ts`: BOM UTF-8, delimitador ES/EN, escape RFC 4180 y anti-inyección, cuadre de totales contra `previewPayrollRange` y verificación de que `packHash` no cambia.

### DT-03 — Biometría opcional en zona administrativa (`PR-O1C`)

- **Brecha actual:** la zona administrativa solo se desbloquea mediante PIN *scrypt*; no existe desbloqueo biométrico opcional.
- **Objetivo:** integrar `expo-local-authentication` detrás de un puerto opcional en `SecurityService` con expiración configurable, manteniendo el PIN *scrypt* como respaldo obligatorio y sin relajar el comportamiento *fail-secure*.
- **Dependencia nativa y mocks:**
  - Instalar `npx expo install expo-local-authentication` (requiere nuevo build dev client / APK en EAS).
  - Crear `test/mocks/expo-local-authentication.ts` y cablearlo en `test/setup.ts`.
- **Contratos:**
  - `src/core/contracts/settings.ts`: añadir `biometricAdminEnabled?: boolean` en `PersonProfile` / `DevicePreferences` (por defecto `false`; modificable solo con zona admin desbloqueada).
  - `src/core/contracts/intents.ts`: añadir `UNLOCK_ADMIN_BIOMETRIC` a `ViewIntent`.
- **Implementación:**
  - `src/services/runtime/security/SecurityService.ts`: definir puerto `BiometricAuthPort` (`isAvailable(): Promise<boolean>`, `authenticate(reason: string): Promise<{ ok: boolean }>`) inyectado en `boot.ts`.
  - `SecurityService.unlockWithBiometrics()`: exige `hasPin === true`, `status !== "locked_out"`, `biometricAdminEnabled === true` y `isAvailable()`; ante cancelación o fallo nunca concede acceso (*fail-secure*); en éxito respeta `ADMIN_UNLOCK_TTL_MS` (o expiración configurable).
  - `app/(tabs)/settings.tsx` y `src/i18n/{es,en}.ts`: mostrar «Desbloquear con biometría» encima del campo PIN cuando esté disponible y activo, e interruptor «Desbloqueo biométrico» dentro de la zona desbloqueada.
- **Pruebas:**
  - `src/services/runtime/__tests__/biometricAdmin.test.ts`: rechazo sin PIN, rechazo sin hardware, cancelación/error no desbloquea, éxito respeta TTL y bloqueo por intentos.
  - `app/(tabs)/__tests__/settings.admin.flow.test.tsx`: cobertura del flujo en pantalla.

### DT-04 — Cierre legal y publicación en tiendas (`PR-O1D` — Hecho en `#131`)

- **Estado actual:** cerrado en código (`PR #131`): `PRIVACY_POLICY_URL` y correo oficial configurados en `src/constants/app.ts`, `docs/privacy.html` y `docs/terms.html` publicados, `DISCLOSURE_VERSION = "2026-12-v5"` en `src/i18n/legal.ts` y cero `TODO(legal)` pendientes en producción.
- **Archivos afectados:**
  - `src/constants/app.ts`: completar `PRIVACY_POLICY_URL` (HTTPS pública, no PDF) y `PRIVACY_CONTACT_EMAIL`.
  - `src/i18n/legal.ts`: sustituir el texto pendiente de revisión legal en `blocks` y `summary` (ES/EN) y subir `DISCLOSURE_VERSION` (p. ej. `"2026-12-v5"`) para forzar re-aceptación.
  - `src/utils/companyPolicy.ts`: confirmar valores por defecto de `caDoubleTime` y `caSeventhDay` según dictamen legal (activados por defecto a `true` desde PR `#128`).
  - `app/legal/disclosure.tsx` y `app/(tabs)/settings.tsx`: enlazar `PRIVACY_POLICY_URL` y `PRIVACY_CONTACT_EMAIL` cuando no sean `null`.
- **Pruebas:**
  - Actualizar expectativas en `src/i18n/__tests__/disclosureB2.test.ts`, `src/navigation/__tests__/disclosureB2.test.tsx` y `src/i18n/__tests__/i18n.test.ts`.
  - Verificar cero `TODO(legal)` restantes en código de producción.

---

## Ola 2 — Refinamiento espacial y de jornada (requiere pruebas en dispositivo)

### DT-05 — Asincronía GPS explícita (`PR-O2A`)

- **Brecha actual:** ante una llegada o salida con precisión insuficiente (`reliabilityIssue`), `GpsExceptionCard` muestra un estado visual derivado, pero no existe una marca persistida ni asiento en el libro que distinga la espera de señal confiable de una sesión `ESPERANDO` o `SALIDA` ordinaria.
- **Objetivo:** formalizar el estado de espera de fix confiable en `bookkeeping` y `LiveShiftPanel` con marca en el libro y transición limpia al resolverse el primer fix válido, sin alterar los 7 estados canónicos de `SessionState`.
- **Contratos:**
  - `src/core/contracts/session.ts`: añadir en `SessionRecord.bookkeeping` el campo opcional `gpsAsync?: { kind: "ARRIVAL_PENDING" | "EXIT_PENDING"; sinceMs: number; lastAccuracyM: number | null } | null`.
  - `src/core/contracts/ledger.ts`: añadir intención/razón informativa (`GPS_ASYNC_ENTERED`, `GPS_ASYNC_RESOLVED`) sin impacto en nómina.
- **Implementación:**
  - `src/services/runtime/monitoring/GeofenceRuntimeService.ts`: al descartar un `ENTER` o `EXIT` por `OUTSIDE_ACCURACY` / `UNRELIABLE_FIX`, emitir hecho de asincronía hacia `SessionEngineService` (deduplicado mientras dure el mismo episodio) y limpiarlo al recibir el primer fix fiable o confirmación manual.
  - `src/services/domain/sessionMachine.ts`: registrar y limpiar `bookkeeping.gpsAsync` + asiento en el libro sin alterar `integrityClass` ni el cálculo de minutos.
  - `src/components/ui/LiveShiftPanel.tsx` y `src/components/ui/gpsException.ts`: priorizar `bookkeeping.gpsAsync` para alimentar `GpsExceptionCard` con la hora real `sinceMs` y permitir confirmación manual directa.
- **Pruebas:**
  - `src/services/domain/__tests__/gpsAsyncState.test.ts`: entrada en asincronía deduplicada, limpieza al recibir fix válido o confirmación manual, y no afectación a `PayrollEngineService`.
  - `src/components/ui/__tests__/gpsException.test.ts`: render con `bookkeeping.gpsAsync` activo.

### DT-06 — Confirmación de inicio tras llegada temprana, optativa (`PR-O2B` — Hecho en `#86`, default actualizado en `#126`)

- **Nota de estado vigente:** implementado en PR `#86`; en `REM-19` (`PR #126`) el valor por defecto de `requireStartConfirmationOnArrival` pasó a `true`.
- **Brecha previa al PR:** al confirmar llegada en geocerca (`ARRIVAL_CONFIRMED`), la jornada pasa de inmediato a `ACTIVA` y comienza a contar tiempo trabajado aunque el operario haya llegado antes de su turno programado.
- **Objetivo:** añadir una bandera opcional en `CompanyPolicy` (apagada por defecto) para separar «llegada registrada al sitio» de «inicio efectivo de trabajo» mediante aviso accionable a la hora programada, conservando intacto el arranque directo actual cuando está desactivada.
- **Contratos:**
  - `src/core/contracts/settings.ts`: en `CompanyPolicy`, añadir `requireStartConfirmationOnArrival?: boolean` (default `false`) y opcionalmente `scheduledShiftStartHHmm?: string | null`.
  - `src/core/contracts/session.ts`: en `bookkeeping`, registrar `arrivedAtMs?: number | null` cuando la llegada precede al inicio efectivo confirmado.
  - `src/core/contracts/intents.ts`: añadir `CONFIRM_WORK_START` (`ViewIntent` / `SessionIntent`).
- **Implementación:**
  - `src/services/domain/sessionMachine.ts`: si `requireStartConfirmationOnArrival === true`, `ARRIVAL_CONFIRMED` anota `bookkeeping.arrivedAtMs` y mantiene la sesión esperando confirmación explícita (o la activa al recibir `CONFIRM_WORK_START`); si la bandera es `false` (defecto), conserva el flujo actual 100% sin cambios.
  - `src/services/runtime/monitoring/NotificationService.ts` + `dayNotices.ts`: programar notificación local accionable «¿Ya empezaste?» a la hora configurada cuando exista `arrivedAtMs` sin `actualStartAtMs`.
  - `app/(tabs)/settings.tsx` (zona admin): interruptor de política en calendario laboral.
  - `app/(tabs)/index.tsx`: tarjeta/botón protagonista «Iniciar trabajo ahora» cuando haya llegada temprana pendiente de inicio.
- **Pruebas:**
  - `src/services/domain/__tests__/earlyArrivalConfirmation.test.ts`: bandera apagada mantiene comportamiento actual; bandera encendida no suma tiempo trabajado entre `arrivedAtMs` y `CONFIRM_WORK_START`, y queda registrado en el libro.

### DT-07 — Umbral de salida inequívoca ampliado (`PR-O2C` — Hecho en `#87`)

- **Nota de estado vigente:** implementado en PR `#87` con `EXTREME_DEPARTURE_M = 1_500` (pendiente solo de calibrar en dispositivo tras RC1).
- **Brecha previa al PR:** `FAR_DEPARTURE_M` (`150 m` en `src/services/runtime/monitoring/geofencePolicy.ts`) acelera el armado frente a rebote temprano, pero confirmar la salida sigue exigiendo `EXIT_CONFIRM_STRIKES = 3` (`~45 s`). Falta validar en campo si a distancias mayores (p. ej. `>= 1000 m`) conviene una señal adicional para evitar esperas cuando el operario ya se alejó claramente en vehículo.
- **Objetivo:** evaluar con datos del acta RC1 en dispositivo si `FAR_DEPARTURE_M` basta o si se introduce una señal de distancia extrema (`EXTREME_DEPARTURE_M`, p. ej. `1000 m`) manteniendo el candado de precisión (`accuracyM <= EXIT_ACCURACY_MAX_M`).
- **Contratos y módulos afectados:**
  - `src/services/runtime/monitoring/geofencePolicy.ts`: nueva señal pura `isExtremeDeparture(distM, radiusM, accuracyM)` (sin bajar el requisito de precisión ni aceptar ubicaciones simuladas `mocked`).
  - `src/services/domain/ExitPolicy.ts`: incorporar señal opcional `extremeDeparture?: boolean` en `confirmExitDecision(...)` (solo si el análisis de campo confirma tasa cero de falsos positivos).
  - `src/services/runtime/monitoring/GeofenceRuntimeService.ts`: pasar la señal calculada a `confirmExitDecision` y anotarla en `geofenceDiag.ts`.
- **Pruebas:**
  - `src/services/runtime/__tests__/geofencePolicy.test.ts` y `src/services/domain/__tests__/ExitPolicy.test.ts`: validar que una lectura imprecisa (`> 50 m`) nunca dispara salida extrema, y mantener sin regresiones los tests de histéresis y 3 strikes (`geofenceH5.task.test.ts`).

---

## Ola 3 — Modelo unificado de tramos y copias

### DT-08 — Tramos homogéneos en nómina (`PR-O3A`)

- **Brecha actual:** hoy `SessionRecord` modela el trabajo en sitio mediante `actualStartAtMs`/`endAtMs` menos `pauses`/`lunch`, y los desplazamientos por separado en `transitSegments[]`. Aunque funciona, obliga a combinar dos estructuras distintas al segmentar por calendario (`periodSlice`), reconstruir (`sessionReplay`) y calcular minutos por sitio (`siteMinutes`).
- **Objetivo:** unificar trabajo en sitio y traslados bajo un arreglo homogéneo de segmentos sin solape ni doble apertura, manteniendo un adaptador de lectura para sesiones cerradas previas y expedientes históricos v1–v6 sin reescribir `packHash`.
- **Contratos (`src/core/contracts/session.ts`):**
  - Definir `WorkSegment` (`{ id, kind: "SITE_WORK" | "TRANSIT" | "TRANSIT_CANCELLED", siteId: number | null, startAtMs: number, endAtMs: number | null, paid: boolean, rateMultiplier: number, countsTowardOvertime: boolean }`).
  - Mantener `transitSegments: TransitSegment[]` como proyección/compatibilidad o añadir campo aditivo `segments?: WorkSegment[]` con migración/adaptador puro `deriveWorkSegments(session)`.
- **Implementación:**
  - `src/services/domain/sessionMachine.ts`: garantizar invariantes de no-solape y un solo tramo abierto (`endAtMs === null`) al abrir, pausar, reanudar, trasladar, dividir (`RESOLVE_SPLIT`) y cerrar.
  - `src/services/domain/PayrollEngineService.ts`, `periodSlice.ts` y `siteMinutes.ts`: consumir `deriveWorkSegments(session)` para sumar minutos regulares/extra y por destino desde una única fuente estructural.
  - `src/services/domain/sessionReplay.ts` y `EvidencePackService.ts`: asegurar que packs v1–v6 sigan verificando bit a bit con `packHash` y `contentHash` intactos.
- **Pruebas:**
  - `src/services/domain/__tests__/workSegments.test.ts`: invariante sin solape, un único tramo abierto, equivalencia numérica 1:1 contra `PayrollEngineService` actual en jornadas simples, multi-destino, traslado cancelado, cruce de medianoche y `RESOLVE_SPLIT`.
  - Regresión completa sobre `payrollTermsFreeze.test.ts` y `EvidencePackService.test.ts` (packs v1–v6).

### DT-09 — Historial y poda de copias `.dtbackup` (`PR-O3B`)

- **Brecha actual:** `KV_KEYS.BACKUP_LAST` (`src/services/persistence/schema.ts`) guarda únicamente la fecha de la última copia creada; `BackupSection` no registra un historial acotado de copias ni ofrece poda automática de archivos locales temporales al exportar.
- **Objetivo:** registrar metadatos ligeros de copias recientes (sin almacenar contraseñas ni contenido sensible) y ofrecer rotación/limpieza opcional de copias locales en caché al exportar una nueva.
- **Contratos y persistencia (`src/services/persistence/schema.ts` y `backupStore.ts`):**
  - Nuevo key opcional o ampliación retrocompatible de `KV_KEYS.BACKUP_HISTORY` (`runtime.backup_history` / `backup.history`, máx. N entradas p. ej. `5`) con `{ createdAtMs, schemaVersion, sessionCount, packCount, filename }` (sin ruta absoluta sensible ni secreto).
  - En `DevicePreferences` o configuración local de `BackupSection`: `backupRetentionCount?: number` (p. ej. `3` o `5` por defecto, optativo).
- **Implementación:**
  - `src/services/application/useCases/appBackup.ts` / `BackupSection.tsx`: tras confirmar el guardado de `.dtbackup`, anexar entrada al historial acotado y ejecutar poda de archivos `.dtbackup` antiguos en `FileSystem.cacheDirectory` manteniendo solo los últimos N.
  - `src/components/blocks/BackupSection.tsx` y `app/system/health.tsx`: mostrar la lista compacta de últimas copias confirmadas (fecha y conteo) junto al estado actual.
- **Pruebas:**
  - `src/services/application/useCases/__tests__/appBackup.test.ts`: confirmar que el historial se recorta al máximo configurado, que no guarda secretos y que la poda nunca borra la copia recién creada ni falla si el directorio está vacío.
  - `app/(tabs)/__tests__/settings.backup.flow.test.tsx`: validar render del historial en Ajustes.

---

## Ola 4 — Backend multi-rol y sincronización (solo si el producto pasa a v2.0 con servidor)

### DT-10 — Evolución de `OfflineQueueService` a *outbox* idempotente, auth rotativa y corrección admin remota (`PR-O4A` / `PR-O4B` / `PR-O4C`)

- **Brecha actual:** `OfflineQueueService` (`src/services/persistence/OfflineQueueService.ts`) y `employerPortal.ts` únicamente encolan expedientes ya sellados (`packId`, `idempotencyKey = packHash`, `nextAttemptAtMs`) para un POST HTTPS optativo cuando la empresa activa el portal; no existen eventos de jornada en *outbox*, cuentas/tokens de usuario ni correcciones administrativas enviadas desde un servidor.
- **Principio rector:** mantener el modelo *local-first* y el libro *append-only*; ningún evento sincronizado reescribe el libro local ni bloquea el fichaje sin red.
- **Sub-PR 4A — *Outbox* de eventos ordenado por secuencia (`src/services/persistence/`):**
  - **Esquema SQLite (`v13+`, sobre el `SCHEMA_VERSION = 12` vigente):** nueva tabla `sync_outbox` (`id`, `employee_id`, `workday_key`, `seq`, `event_type`, `payload_json`, `idempotency_key`, `status` [`PENDING` | `IN_FLIGHT` | `APPLIED` | `CONFLICT` | `REJECTED`], `attempts`, `next_attempt_at_ms`, `created_at_ms`).
  - **Eventos cubiertos:** `START_DAY`, `ARRIVAL_CONFIRMED`, `PAUSE_START`, `PAUSE_END`, `TRANSFER_START`, `CLOSE_DAY`, además del envío de expedientes ya existente.
  - **Envío por lotes y vuelo único:** `SyncService` con *mutex* de vuelo único (`ConcurrencyGuardService`), acotado al `employee_id` autenticado (en teléfonos compartidos, los pendientes de otro empleado quedan intactos), enviando lotes en orden estricto por `workday_key` + `seq` y procesando respuesta individual por ítem (`APPLIED` → ack, `DUPLICATE` → ack idempotente, `REJECTED` transitorio → *backoff* exponencial, `CONFLICT` / rechazo definitivo → aparcar sin reenviar).
- **Sub-PR 4B — Autenticación Bearer/refresh rotativa (`src/services/runtime/security/`):**
  - **Almacén seguro:** credenciales de sesión (`accessToken`, `refreshToken`, `employeeId`, `role`) custodiadas en `SecureStore` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`), nunca en `KV_KEYS` planos ni en `.dtbackup`.
  - **Cliente HTTP (`src/services/persistence/apiClient.ts`):** inyección automática de `Authorization: Bearer <token>`, renovación con *single-flight* ante `401` usando *refresh token* rotativo (el servidor invalida el anterior), y códigos de error estructurados que indiquen si renovar, reconciliar, esperar o no reintentar.
- **Sub-PR 4C — Corrección administrativa remota con bloqueo (`src/services/domain/` + `app/system/conflict.tsx`):**
  - **Regla de dominio:** cuando el servidor devuelve un evento de corrección administrativa (`ADMIN_CORRECTION` con nota obligatoria y actor `ADMIN`), `sessionMachine` lo anexa al libro como hecho nuevo que prevalece sobre esa jornada y bloquea nuevas mutaciones del empleado sobre ese `sessionId` (`SESSION_LOCKED_BY_ADMIN`).
  - **Resolución local:** el cliente marca sus eventos locales rechazados en `CONFLICT`, registra el evento ganador del administrador y nunca vuelve a reenviar los eventos descartados.
- **Pruebas:**
  - `src/services/persistence/__tests__/syncOutbox.test.ts`: orden por secuencia, idempotencia ante reintento, aislamiento multi-empleado, vuelo único y *backoff* con respuestas mixtas por lote.
  - `src/services/runtime/__tests__/authRefresh.test.ts`: rotación de *refresh token*, *single-flight* ante `401` concurrentes y aislamiento en `SecureStore`.
  - `src/services/domain/__tests__/adminRemoteCorrection.test.ts`: prevalencia de `ADMIN_CORRECTION`, bloqueo de ediciones del empleado y no-reenvío de eventos locales en conflicto.

---

## Descartado por diseño en `dual-tracker@1.0.0`

- **Doble tipografía y anillo con nodos (W Tracker):** el proyecto ya consolida `Inter` 400/500/600, `PinClockMark`, `ArrivalMark` y paleta Obsidian/Porcelain auditada por `npm run audit:theme`.
- **Servidor multi-rol en v1.0.0:** fuera de alcance hasta cerrar pruebas de campo RC1 en dispositivo (`docs/testing/PRUEBAS_RC1.md`).

---

## Deuda UI/Arquitectura (`docs/audits/UI_ARCHITECTURE_AUDIT.md`, estado al 2026-12-14)

- **Cerrado en PRs `#129` y `#135`–`#141`:** estados de error en pantallas `useQuery` (`REM-09`), error de PIN en `DeleteSessionModal`, correo oficial `bdevdpaz@gmail.com`, limpieza de código muerto (`flags.ts`, `CardHeader`, `Row`, `KeyValueRow`, `LoadingOverlay`), `IconBox`, `FONT.mono`/`font()`, desacoplo de los 10 imports `components → services`, división de `AdminZonePanel`/`index.tsx`/`settings.tsx` (>700 L), `BrandMark` semántico y alineación de las 194/194 suites de Jest.
- **Pospuesto para V1.x (no bloquea RC1):** consolidar 5 `<ModalShell>` inline en `ConfirmActionModal` o modales dedicados, dividir `LunchModal` (3 modos), unificar `ScreenContainer`/`headerRight` en rutas secundarias, tokenizar ~6 `letterSpacing`/`borderWidth`/`height: 6` menores, retirar ~60 símbolos exportados sin consumidores externos y limpiar 5 *warnings* menores de `lint` (`import/no-duplicates`).
