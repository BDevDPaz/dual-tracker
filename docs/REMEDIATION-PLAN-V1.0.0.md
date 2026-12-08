# Plan de Remediación Consolidado — Dual Tracker V1.0.0

**Base verificada:** Rama `main` (`1f8df24`), `AUDIT-VERIFICATION-TEMPLATE.md` (Auditoría Técnica/Forense, Permisos/Capacidades y Preferencias del Usuario), `PROJECT_STATE.md`, `CHANGELOG.md`, `AGENT.md`.  
**Estado:** Planificación cerrada — **sin modificaciones de código aplicadas**.

> **Nota de depuración de duplicados:** El desfase documental previo (`SCHEMA_VERSION = 12` en `PROJECT_STATE.md:66` y placeholders de `AGENT.md`) ya quedó resuelto en el PR #109 (`789f3b8`), y la confirmación por deslizamiento (`SlideToConfirm`) en borrado/cierres quedó resuelta en el PR #92. No se listan como pendientes.

---

## 1. Matriz Única de Remediación

| ID | Hallazgo | Archivo(s) afectados | Severidad | Riesgo para usuario | Riesgo probatorio | Riesgo de regresión | Complejidad estimada | Recomendación | Clasificación |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REM-01** | `emergencyContactSealed` no se descifra al exportar ni se re-cifra al importar `.dtbackup` | `src/services/persistence/backupStore.ts` (`:116`, `:225`) | **Alta** | Pérdida total del contacto de emergencia al restaurar en otro teléfono o tras fallo de llavero | Bajo (no altera jornadas/ledger) | **Baja** (patrón idéntico al de `companyEmailSealed`) | **Baja** (~30–60 min) | Descifrar `emergencyContactSealed` al exportar y re-cifrarlo al importar con la Master Key destino | **Bloqueante V1.0.0** |
| **REM-02** | Texto del Aviso B2 y `legal.ts` marcados `TODO(legal)` (`DT-04`) | `src/constants/app.ts`, `src/i18n/legal.ts`, `docs/privacy.html`, `docs/terms.html` | **Alta** | Divulgación legal no validada antes de publicar | **Alto** (validez del consentimiento informado) | **Baja** (solo textos y versión de aviso) | **Baja** | **Aplicado:** configurados `PRIVACY_POLICY_URL` (GitHub Pages) y `PRIVACY_CONTACT_EMAIL`, publicables desde `docs/privacy.html` y `docs/terms.html`, y retirados los `TODO(legal)` | **Aplicado V1.0.0** |
| **REM-03** | Falta validación en APK `preview` (`RC1`): acta vacía, geocerca `P-1..P-10`, contraste/TalkBack y verificación sin `SYSTEM_ALERT_WINDOW` | `docs/PRUEBAS_RC1.md`, `docs/PRUEBAS_GEOCERCA.md`, `app.json` | **Alta** | Posibles fallos reales de GPS/Doze/permisos no detectables en Jest | **Alto** (sin evidencia de pruebas en campo del binario final) | **Nula** (solo pruebas y verificación) | **Media** (tiempo de pruebas en calle + inspección APK) | Compilar `preview`, verificar permisos con `aapt`/`pyaxmlparser`, ejecutar `P-1..P-10` y firmar acta | **Bloqueante V1.0.0** |
| **REM-04** | Auto-traslado multi-sitio silencioso (`beginTransfer`) al pasar por otro sitio guardado en `ACTIVA`/`SALIDA` | `src/services/runtime/monitoring/GeofenceRuntimeService.ts`, `NotificationService.ts`, `app/(tabs)/index.tsx`, `app.json` | **Alta** | Cambia el sitio y estado a `TRASLADO` sin acción del trabajador | **Alto** (contamina visitas y genera `Integrity degraded` en auditoría) | **Media** (toca máquina de geocerca y tests `geofence.task` / `geofenceH5`) | **Media** | **Aplicado (Opción A):** `suggestTransfer()` registra el hecho espacial y emite notificación accionable + tarjeta en *Hoy* (`CONFIRM_SUGGESTED_TRANSFER` / `DISMISS_TRANSFER_SUGGESTION`) con cooldown de 15 min; `app.json` alineado sin check-in/out automático | **Aplicado V1.0.0** |
| **REM-05** | Claves `i18n` faltantes mostradas literales en UI (`audit.hideEvents`, `audit.showAllEvents`, `settings.adminPin`, `settings.weakPinWarning`, `sites.osLimitHint`, `sites.showMoreVisits`, `kv.lastFix`) | `src/components/blocks/SessionAuditView.tsx` (`:301`), `src/i18n/es.ts`, `src/i18n/en.ts` | **Media** | Etiquetas técnicas crudas visibles en pantalla | Bajo | **Muy baja** (solo strings + test estático) | **Baja** (~30 min) | Agregar todas las claves faltantes en `es.ts`/`en.ts` y añadir validación cruzada en `i18n.test.ts` | **Recomendado V1.0.0** |
| **REM-06** | `scheduleEarlyArrivalStartPrompt` fuerza `sound: true` ignorando `soundEnabled` y `quietHours` | `src/services/runtime/monitoring/NotificationService.ts` (`:766`) | **Media** | Suena la alerta temprana aunque el usuario la silenciara o estuviera en horario de silencio | Nulo | **Muy baja** | **Baja** (~15 min) | Reemplazar `sound: true` por `await shouldPlaySound()` y asignar `channelId: DEFAULT` en el `trigger` | **Recomendado V1.0.0** |
| **REM-07** | En Android 8+, desactivar `vibrationEnabled` en Ajustes no actualiza el canal de notificaciones ya creado | `src/services/runtime/monitoring/NotificationService.ts` (`:202-227`) | **Media** | Notificaciones siguen vibrando tras apagar vibración | Nulo | **Baja** (afecta gestión de canales Android) | **Baja-Media** (~45 min) | Usar 2 canales (`DEFAULT_VIBRATE` y `DEFAULT_SILENT`) y seleccionar según `vibrationEnabled` | **Recomendado V1.0.0** |
| **REM-08** | Textos genéricos en inglés en `Info.plist` (`NSFaceIDUsageDescription` y `NSLocationAlwaysUsageDescription`) | `app.json` (`plugins`, `ios.infoPlist`) | **Baja-Media** | Diálogos iOS de Face ID / ubicación con texto genérico en inglés | Nulo | **Nula** en Android; requiere prebuild iOS | **Baja** | **Aplicado:** añadidos `NSLocationAlwaysUsageDescription`, `NSFaceIDUsageDescription` y plugin `expo-local-authentication` (`faceIDPermission`) en español | **Aplicado V1.0.0** |
| **REM-09** | `Historial` sin estado de carga/error y `Reportes` sin estado de error de consulta (`PROJECT_STATE.md` §4) | `ScreenStatusBanner.tsx`, `DeleteSessionModal.tsx`, `history.tsx`, `reports.tsx`, `settings.tsx`, `index.tsx`, `pack/[packId].tsx`, `session/[id].tsx`, `trace.tsx`, `health.tsx` | **Baja** | Pantalla en blanco o confusa si falla una lectura | Bajo | **Baja** | **Baja** | **Aplicado:** estado `error` en `ScreenStatus`/`ScreenStatusBanner`, manejo `.error` + reintento en pantallas `useQuery`, guardia de hidratación en `settings.tsx`, error de PIN en `DeleteSessionModal` y quick wins DS (`FONT.mono`, `ICON.xxl`) | **Aplicado V1.0.0** |
| **REM-10** | Comentario desactualizado en `app.config.ts` («El último preview fue versionCode 3») | `app.config.ts` (`:13`) | **Baja** | Ninguno (solo documentación interna) | Nulo | **Nula** | **Trivial** (~5 min) | Actualizar comentario al cerrar build `preview` RC1 | **Diferible V1.x** |
| **REM-11** | `backupRetentionCount` existe en contrato y lógica sin control en UI | `src/core/contracts/settings.ts` (`:167`, `:184`), `src/services/application/useCases/appBackup.ts` (`:212`) | **Baja** | Usuario no puede ajustar cuántas copias locales conserva | Nulo | **Baja** | **Baja** (~30 min) | Exponer selector en Ajustes o documentarlo como límite fijo (`5`) | **Diferible V1.x** |
| **REM-12** | Permisos `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE` presentes en `AndroidManifest.xml` sin uso activo | `app.json` (`blockedPermissions`), `AndroidManifest.xml` | **Baja** | Posible observación en Play Store si no se justifican | Nulo | **Baja** (validar `expo-sharing` / `expo-file-system` en APK) | **Baja** | Evaluar bloquearlos tras confirmar en dispositivo que `.dtbackup` y PDFs operan sin ellos | **Diferible V1.x** |
| **REM-13** | Sin opción para ocultar montos/salarios en pantalla ni `FLAG_SECURE` en selector de apps recientes | `app/(tabs)/index.tsx`, `app/(tabs)/reports.tsx` | **Baja** | Terceros viendo la pantalla pueden ver tarifa/montos | Nulo | **Baja-Media** | **Media** | Evaluar toggle de privacidad visual y máscara en app switcher para V1.x | **Diferible V1.x** |
| **REM-14** | Reloj autoritativo depende de `Date.now()` local sin TSA externo (`DT-10`) | `src/services/evidence/TimeAuthorityService.ts` (`:85-86`) | **Alta (forense)** | Manipulación de hora del teléfono fuera de ventana de red | **Alto** (sin prueba criptográfica externa de fecha/hora) | **Alta** (requiere backend/red) | **Alta** (V2.0) | Integrar TSA (RFC 3161) / servidor de tiempo en V2.0 | **Diferible V2.0** |
| **REM-15** | Firma Ed25519 opcional con fallback `"unsigned-v1"` cuando falta llavero (`DT-10`) | `src/services/evidence/EvidencePackService.ts` | **Media-Alta (forense)** | Expedientes sin firma criptográfica de origen en dispositivos sin llavero | **Alto** (no hay no-repudio de origen en `"unsigned-v1"`) | **Alta** | **Alta** (V2.0) | Exigir firma obligatoria / custodia en servidor para expedientes certificables | **Diferible V2.0** |
| **REM-16** | *(Resuelto en v5/v6)* `contentHash` **sí** ata `payloadJson` y `prevHash` en `evidence.ledgerHashes`; solo queda comentario legado en `:486` | `src/services/evidence/EvidencePackService.ts` (`:486`, `:682-696`), `IntegrityLedgerService.ts` (`:427-433`) | **Cerrado** (solo comentario legado) | Ninguno | **Cubierto en v5/v6** (`verify()` recomputa `chainHash` sin SQLite; solo asientos `sessionId === null` quedan fuera por idempotencia) | **Nula** | **Trivial** | Actualizar comentario legado en `:486` | **Diferible V1.x (Ya implementado)** |

---

## 2. Dependencias y Orden Seguro de Ejecución

Para minimizar regresiones y evitar compilar binarios de más:

1. **Bloque A — Código JS/TS puro (sin tocar `app.json` ni nativo):**
   - `REM-01` (backup de `emergencyContactSealed`) → independiente, prioridad máxima por pérdida de datos.
   - `REM-06` + `REM-07` (ambos viven en `NotificationService.ts`) → conviene resolverlos juntos en un solo PR para no tocar dos veces la lógica de canales/notificaciones.
   - `REM-05` (`i18n`) + `REM-09` (estados de carga/error en `Historial`/`Reportes`) → cambios de UI aislados.
2. **Bloque B — Decisiones pendientes del dueño (`REM-04` y `REM-02`):**
   - `REM-04` (`beginTransfer` en `GeofenceRuntimeService.ts`) **depende** de tu asesoría antes de codificar, y su cambio debe entrar **antes** de correr las pruebas físicas de geocerca (`REM-03`), porque altera el comportamiento en campo.
   - `REM-02` (`DT-04` revisión legal de B2) puede avanzar en paralelo, pero debe cerrar antes de generar el build de producción final.
3. **Bloque C — Nativo y Cierre RC1 (`REM-08` → `REM-03`):**
   - `REM-08` (localización en `app.json` para iOS) debe aplicarse **antes** de compilar el binario `preview` / `production`, ya que modifica el prebuild nativo.
   - `REM-03` (compilar `preview`, verificar permisos sin `SYSTEM_ALERT_WINDOW` y llenar acta `PRUEBAS_RC1.md` + `PRUEBAS_GEOCERCA.md`) **depende** de que `Bloque A`, `REM-04` (si se aplica en V1.0.0) y `REM-08` estén fusionados en `main`.
4. **Bloque D — Post-V1.0.0 (`REM-10..13` en V1.x; `REM-14..16` en V2.0):**
   - `REM-14` y `REM-15` comparten arquitectura de servidor/manifiesto v7 (`DT-10`), por lo que deben diseñarse juntos en V2.0 (`REM-16` ya quedó cubierto en código desde el manifiesto v5/v6).

---

## 3. Detalle por Corrección: Cambio Observable y Pruebas Requeridas

### `REM-01` — Contacto de emergencia en `.dtbackup`
- **Comportamiento observable para el usuario:** Al exportar un `.dtbackup` y restaurarlo en otro teléfono (o tras reinstalar/perder llavero), el nombre y teléfono del contacto de emergencia siguen apareciendo intactos en Ajustes → Trabajador en lugar de aparecer vacíos o corruptos.
- **Pruebas a agregar/actualizar:**
  - `src/services/application/useCases/__tests__/appBackup.test.ts` y `src/services/persistence/__tests__/backupCodec.test.ts`: exportar con `emergencyContactName` + `emergencyContactPhone` poblados, rotar/limpiar la Master Key en `SecureStore` simulando otro dispositivo, importar y verificar que `SettingsService.load()` recupera ambos valores exactos.

### `REM-02` — Revisión legal Aviso B2 (`DT-04`)
- **Comportamiento observable para el usuario:** El aviso de ubicación del onboarding y Ajustes muestra el texto definitivo aprobado por asesoría legal (y si cambia la versión del texto, quienes aceptaron la versión anterior vuelven a ver el aviso vigente según `DualDisclosureService`).
- **Pruebas a agregar/actualizar:**
  - Actualizar snapshots/aserciones de versión y contenido en `disclosureB2.test.ts` y `DualDisclosureService.test.ts` si cambia la versión del descargo.

### `REM-03` — Validación física RC1 (`preview` APK)
- **Comportamiento observable para el usuario:** Garantía verificada en teléfono real de que la app instalada sin Metro no pide `SYSTEM_ALERT_WINDOW`, las geocercas sobreviven reinicios/Doze y las pantallas cumplen contraste y TalkBack.
- **Pruebas / validaciones a ejecutar:**
  - Inspección del APK `preview` con `aapt` o `pyaxmlparser` confirmando ausencia de `SYSTEM_ALERT_WINDOW`.
  - Llenado completo de `docs/PRUEBAS_RC1.md` §Acta y `docs/PRUEBAS_GEOCERCA.md` (`P-1` a `P-10`).

### `REM-04` — Auto-traslado multi-sitio (`beginTransfer`)
- **Comportamiento observable para el usuario:** Pasar cerca o entrar en otro sitio guardado mientras tienes una jornada `ACTIVA` ya **no** cambiará automáticamente tu turno a `TRASLADO` ni creará visitas fantasmas. Según la opción que elijas tras tu asesoría: (A) verás un aviso preguntando si quieres cambiar/trasladar, (B) solo ocurrirá si activas un toggle en Ajustes, o (C) solo se monitoreará tu sitio actual hasta que pulses Traslado manual.
- **Pruebas a agregar/actualizar:**
  - `src/services/runtime/tasks/__tests__/geofence.task.test.ts` y `geofenceH5.task.test.ts`: actualizar las expectativas de `ENTER` en `siteB` mientras `ACTIVA` para reflejar el nuevo comportamiento elegido (no mutar estado silenciosamente).

### `REM-05` — Claves `i18n` faltantes
- **Comportamiento observable para el usuario:** Desaparecen textos crudos como `audit.hideEvents`, `audit.showAllEvents`, `settings.adminPin`, `settings.weakPinWarning`, `sites.osLimitHint`, `sites.showMoreVisits` y `kv.lastFix`, mostrándose en español o inglés según el idioma activo.
- **Pruebas a agregar/actualizar:**
  - `src/i18n/__tests__/i18n.test.ts`: agregar prueba automática que extraiga llamadas estáticas `t("...")` en `src/` y `app/` y falle si alguna clave no existe en `es.ts` o `en.ts`.

### `REM-06` — Sonido y `quietHours` en inicio temprano
- **Comportamiento observable para el usuario:** Si tienes el sonido apagado o estás dentro de tu horario de silencio, el recordatorio `"¿Ya empezaste?"` llegará en silencio en lugar de sonar.
- **Pruebas a agregar/actualizar:**
  - `src/services/runtime/monitoring/__tests__/NotificationService.test.ts`: probar `scheduleEarlyArrivalStartPrompt()` con `soundEnabled: false` y dentro de `quietHours`, verificando `sound: false` en `scheduleNotificationAsync`.

### `REM-07` — Vibración dinámica de notificaciones en Android 8+
- **Comportamiento observable para el usuario:** Al apagar "Vibración y hápticos" en Ajustes, tanto los gestos dentro de la app como las **nuevas notificaciones** en Android dejarán de vibrar de inmediato sin tener que reinstalar la app ni cambiar las preferencias del teléfono a mano.
- **Pruebas a agregar/actualizar:**
  - `NotificationService.test.ts`: verificar selección de canal vibrante vs silencioso según `vibrationEnabled` en `notifyImmediate` y `schedule*`.

### `REM-08` — Localización en `Info.plist` (iOS)
- **Comportamiento observable para el usuario:** En iPhone/iPad, los diálogos nativos de Face ID y ubicación siempre muestran mensajes claros en español en lugar de `"Allow Dual Tracker to use Face ID"` o `"Allow Dual Tracker to access your location"`.
- **Pruebas a agregar/actualizar:**
  - `src/core/__tests__/buildConfig.test.ts`: verificar que la configuración evaluada de Expo incluya `faceIDPermission` y `NSLocationAlwaysUsageDescription` no genéricos.

### `REM-09` — Estados de carga y error en `Historial` y `Reportes`
- **Comportamiento observable para el usuario:** Si falla una consulta local en Historial o Reportes, o mientras carga, verá un indicador de carga o mensaje de error con opción de reintentar en vez de una vista vacía.
- **Pruebas a agregar/actualizar:**
  - Tests de flujo en `app/(tabs)/__tests__/` simulando rechazo de lectura en `Historial` y `Reportes` y verificando renderizado de estado de error.

### `REM-10`, `REM-11`, `REM-12`, `REM-13` (Diferibles V1.x)
- **Cambio observable:** Limpieza interna (`REM-10`), nuevo selector opcional de retención de backups (`REM-11`), menos permisos heredados en Play Store (`REM-12`), y modo privacidad visual (`REM-13`).
- **Pruebas:** `buildConfig.test.ts` (`REM-12`), `settings.worker.flow.test.tsx` (`REM-11`, `REM-13`).

### `REM-14`, `REM-15` (Diferibles V2.0 — `DT-10`)
- **Cambio observable:** Sellado con fecha/hora certificada externamente y rechazo de sellado sin firma criptográfica válida.
- **Pruebas:** Nueva suite de verificación criptográfica y de TSA en V2.0.

*(Nota sobre `REM-16`: verificado en `main` `1f8df24` que desde el manifiesto v5/v6 `IntegrityLedgerService.summarize` exporta `prevHash` y `payloadJson` en `evidence.ledgerHashes`, `contentOf()` los incluye en `contentHash` para asientos con sesión, y `EvidencePackService.verify()` `:682-696` ya los verifica sin SQLite; solo resta limpiar el comentario legado en `EvidencePackService.ts:486`.)*

---

## 4. Hallazgos Agregados (REM-17 a REM-19)

| ID | Hallazgo | Archivo(s) afectados | Severidad | Recomendación | Clasificación |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **REM-17** | `PIN_LOCKOUT_STEPS` tenía solo 1 escalón (`5→5m`) y `PIN_MIN_LENGTH=4` frente a `docs/PIN_APROVISIONAMIENTO.md:55` (4 escalones y ≥ 6 dígitos) | `src/config/provisional.ts` (`:71-93`) | **Alta (seguridad)** | Implementar en código los 4 escalones (`3→30s`, `5→5m`, `8→30m`, `10→24h`) y mínimo 6 dígitos (6–8) | **Bloqueante V1.0.0** |
| **REM-18** | `EvidencePackService.verify()` sin llamadores en producción y sin verificador externo CLI | `app/report/pack/[packId].tsx`, `scripts/verify-pack.ts`, `src/i18n/` | **Alta (probatorio)** | Añadir botón/estado «Verificar expediente» en UI y script independiente `scripts/verify-pack.ts` | **Recomendado V1.0.0** |
| **REM-19** | `requireStartConfirmationOnArrival` por defecto en `false` (`SettingsService.ts:84`) | `src/services/persistence/SettingsService.ts` (`:84`) | **Media-Alta (producto)** | Cambiar el default a `true` (llegar al sitio ≠ empezar a trabajar; el switch en Admin se mantiene) | **Recomendado V1.0.0** |
