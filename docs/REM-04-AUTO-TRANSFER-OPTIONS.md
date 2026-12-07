# Análisis de Opciones — REM-04: Auto-traslado Multi-sitio (`GeofenceRuntimeService.ts`)

**Archivo involucrado:** `src/services/runtime/monitoring/GeofenceRuntimeService.ts` (`buildRegions()` líneas `259–279`, `beginTransfer()` línea `468`, llamadas en `:826` y `:1296`).  
**Estado actual:** **Sin cambios en código** (pendiente de decisión explícita).

---

## Contexto del comportamiento actual

Mientras la jornada está abierta en estado `ACTIVA` o `SALIDA`, `buildRegions()` registra como geocercas activas (`notifyOnEnter: true`) **todos los sitios guardados** del usuario hasta `MAX_MONITORED_REGIONS`. Al detectar un `ENTER` (`:826`) o muestra (`:1296`) dentro de otro sitio guardado distinto al actual, `beginTransfer()` despacha automáticamente `START_TRANSFER` (`TRASLADO`) y `ARRIVAL_CONFIRMED` con actor `"GEOFENCE"`, sin intervención ni confirmación del trabajador.

---

## Opción A — Confirmación explícita (Detectar y proponer, nunca mutar en silencio)

La app sigue monitoreando los sitios guardados en segundo plano para detectar llegadas, pero cuando detecta entrada en un sitio distinto mientras está `ACTIVA`, **no** ejecuta `beginTransfer()`. En su lugar, registra el hecho espacial en el trail y emite una notificación local accionable (y/o banner en *Hoy*) preguntando al usuario si desea iniciar traslado o cambiar al nuevo sitio.

- **Impacto operativo:** El estado laboral (`ACTIVA`, `TRASLADO`, `siteId`) solo cambia si el trabajador confirma explícitamente la acción en la notificación o en la pantalla *Hoy*. Pasar frente a otro sitio o detenerse brevemente cerca no altera el turno en curso.
- **Impacto probatorio:** Preserva el principio central de Dual Tracker (*las geocercas registran hechos físicos; las decisiones laborales tienen autoría humana*). El hecho espacial (`ENTER` en sitio B) queda auditable en `spatial_facts`, pero no inventa visitas ni genera `Integrity degraded` accidentales por cambios de sitio no deseados.
- **Impacto en experiencia de usuario:** Mayor sensación de control y ausencia de sorpresas al revisar *Hoy* o *Sitios*. Introduce un toque de confirmación cuando el traslado sí es real; si el usuario ignora la notificación, la jornada sigue normalmente en el sitio original.
- **Cambios requeridos:**
  - En `GeofenceRuntimeService.ts`: reemplazar la llamada directa a `beginTransfer()` en `:826` y `:1296` por un evento/aviso de propuesta (`TRANSFER_SUGGESTED` o `NotificationService.notifyTransferSuggestion(sessionId, toSiteId)` con acciones *Sí, trasladar* / *Ignorar*) y persistencia temporal en KV para mostrar banner en *Hoy* si las notificaciones están bloqueadas.
  - En `NotificationService.ts` / `app/(tabs)/index.tsx`: categoría de notificación accionable y handler que despache `START_TRANSFER` + `ARRIVAL_CONFIRMED` solo al confirmar.
  - En `src/i18n/es.ts` y `en.ts`: textos del aviso y acciones.
- **Casos límite:**
  - **Notificaciones desactivadas en el SO:** debe existir fallback en banner in-app en *Hoy* (similar a `AUTO_CLOSE_BANNER`) para que el usuario pueda confirmar al abrir la app.
  - **Rebote de señal GPS:** aplicar cooldown/deduplicación por `(sessionId, toSiteId)` para no spamear al usuario si oscila en el borde de la geocerca.
  - **Confirmación tardía:** si el usuario toca la notificación 20 minutos después, validar que la jornada siga abierta y que la llegada siga siendo coherente antes de mutar el estado.

---

## Opción B — Opt-in administrativo (`autoTransferOnSiteEntry`, apagado por defecto)

Se conserva la lógica de `beginTransfer()` únicamente detrás de una bandera de política (`CompanyPolicy.autoTransferOnSiteEntry?: boolean`, `false` por defecto). Con la bandera apagada, no ocurre ningún auto-traslado; si un administrador la activa en Ajustes → Administrador, opera el auto-traslado automático actual.

- **Impacto operativo:** Por defecto (para todos los usuarios nuevos y existentes sin la bandera activada), elimina los traslados automáticos involuntarios. Permite que empresas con rutas multi-sitio estrictas habiliten el cambio automático si así lo deciden.
- **Impacto probatorio:** Con la bandera en `false` (default), protege la integridad de los registros de visitas. Con la bandera en `true`, mantiene trazabilidad de política explícita (`SETTINGS_CHANGED` / `COMPANY_POLICY`) que documenta que la empresa autorizó el comportamiento automático.
- **Impacto en experiencia de usuario:** Cero fricción para el trabajador promedio (comportamiento predecible por defecto) y flexibilidad para administradores que sí quieran automatización total.
- **Cambios requeridos:**
  - En `src/core/contracts/settings.ts` y `SettingsService.ts`: agregar `autoTransferOnSiteEntry?: boolean` en `CompanyPolicy` (default `false`).
  - En `GeofenceRuntimeService.ts`: en `buildRegions()` y `beginTransfer()`, consultar `settings.company.autoTransferOnSiteEntry === true` antes de registrar sitios secundarios o disparar `beginTransfer()`.
  - En `src/components/blocks/AdminZonePanel.tsx` + `src/i18n/`: switch en zona Administrador con explicación clara del efecto.
- **Casos límite:**
  - **Migración de empresas existentes:** al dejar `false` cuando el campo es `undefined`, cambia el comportamiento por defecto respecto a la versión actual de `main` (lo cual es precisamente el objetivo buscado).
  - **Cambio de bandera con jornada abierta:** `buildRegions()` debe re-sincronizarse si se activa/desactiva mientras hay una jornada `ACTIVA`.

---

## Opción C — Monitoreo estricto de un solo sitio

`buildRegions()` registra exclusivamente la geocerca del sitio activo de la jornada (`target.siteId`). Los demás sitios guardados **no** se monitorean mientras la jornada está `ACTIVA`. Un cambio de sitio o traslado ocurre únicamente cuando el usuario inicia `TRASLADO` manualmente en *Hoy* y selecciona el sitio destino.

- **Impacto operativo:** Es el modelo más simple y determinista. Reduce el consumo de batería y el número de regiones registradas en el SO (`1` región en lugar de hasta `MAX_MONITORED_REGIONS`).
- **Impacto probatorio:** Garantiza al 100% que ninguna geocerca secundaria dispare cambios de estado o eventos en el ledger sin acción manual previa. El trail sigue guardando breadcrumbs si el modo de rastro es `BREADCRUMB`, pero sin atribuir entradas automáticas a otros sitios.
- **Impacto en experiencia de usuario:** Total previsibilidad: la app jamás cambia de sitio sola. A cambio, si el trabajador olvida pulsar "Traslado" al salir hacia un segundo sitio, la llegada al segundo sitio no se detectará automáticamente.
- **Cambios requeridos:**
  - En `GeofenceRuntimeService.ts`: simplificar `buildRegions()` para devolver `[primary]` cuando `domainStatus === "ACTIVA"`, y solo registrar el sitio destino cuando `domainStatus === "TRASLADO"` (si tiene destino fijado). Retirar o desactivar la llamada automática a `beginTransfer()` en `:826` y `:1296` en estado `ACTIVA`.
  - Actualizar tests existentes de multi-sitio automático en `geofence.task.test.ts` y `geofenceH5.task.test.ts`.
- **Casos límite:**
  - **Traslado manual sin elegir destino previo:** si el usuario inicia `TRASLADO` sin seleccionar destino de antemano, sí debe seguir pudiendo detectar llegada a cualquiera de sus sitios guardados mientras está en estado `TRASLADO`.
  - **Reversión / cancelación de traslado (`maybeArmReregisterGuard`):** asegurarse de conservar la guardia de re-registro al cancelar un traslado manual lejos del sitio origen.

---

## Comparativa rápida

| Criterio | Opción A (Confirmación) | Opción B (Opt-in `false` por defecto) | Opción C (1 solo sitio) |
| :--- | :--- | :--- | :--- |
| **Falsos traslados por pasar cerca** | Eliminados (requiere toque) | Eliminados por defecto | Eliminados al 100% |
| **Asistencia si olvida pulsar Traslado** | Sí (avisa al llegar) | Solo si Admin lo activa | No |
| **Complejidad de implementación** | Media-Alta | Media | Baja |
| **Impacto en batería / regiones SO** | Igual al actual | Igual o menor (si `false` no registra otros sitios) | Menor (1 región) |
