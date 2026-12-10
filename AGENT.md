# AGENT.md

## 1. Propósito y Alcance
- **Proyecto:** Dual Tracker (`BDevDPaz/dual-tracker`, paquete `com.bdevdpaz.dualtracker`).
- **Objetivo actual:** Desbloquear `1.0.0-rc.1` (candidata suspendida para integrar Labor OS) mediante el **Bloque A Pre-RC1** (`docs/INFORME_INTEGRACION_DUAL_TRACKER_LABOR_OS.md` y `docs/GUIA_IMPLEMENTACION_DUAL_TRACKER_LABOR_OS.md`): puente `POST /v1/portal/packs:ingest` con verificación `Ed25519` + `PrePayrollAuditGate` + TSA externa RFC 3161, compuerta AB 1331 off-duty, paridad LA 2026–2027, cierre de acta `docs/PRUEBAS_RC1.md` contra staging HTTPS, confirmación legal `DT-04` (`docs/privacy.html`) y validación visual en claro/oscuro/alto contraste.
- **Fuera de alcance de `1.0.0-rc.1` (Bloque B / GA `1.0.0`):** Canal granular `/v1/edge/punches:batch`, implementación nativa de `modules/device-integrity` (`Play Integrity` / `App Attest`), worker de renovación RFC 4998 a 90 días, vistas móviles del Portal DLSE y Terraform WORM de producción.

## 2. Arquitectura y Convenciones Técnicas
- **Stack principal:** TypeScript, Expo SDK 54 (`expo ~54.0.35`), React Native `0.81.5`, Expo Router, SQLite local en modo `WAL` (`expo-sqlite`), cifrado de campos AES-GCM / firmas Ed25519 (`@noble/ciphers`, `@noble/ed25519`, `@noble/hashes`), Jest (`jest --runInBand --watchman=false`) y EAS Build.
- **Estructura de carpetas:** Pantallas en `app/`; componentes UI, bloques, modales, soporte, marca y trazo en `src/components/`; dominio, aplicación, evidencia, persistencia y runtime en `src/services/`; contratos, hooks, selectores y store en `src/core/`; copias y legal en `src/i18n/`; utilidades en `src/utils/`; módulos nativos en `modules/`.
- **Convenciones:** TypeScript estricto (`tsc --noEmit`), ESLint (`expo lint`), auditoría de tema (`npm run audit:theme`), fechas (`npm run check:dates`), libro `ledger_entries` append-only protegido por triggers SQLite, autoridad única de tiempo en `TimeAuthorityService`, y prohibición de mutar hechos históricos o mezclar calidad GPS con cálculo de nómina.
- **Vocabulario de runtime (D3):** `RuntimeSupervisor` (`src/services/runtime/supervisor/`), Recovery Layer (`runtime/recovery/`), Health Layer (`runtime/health/`), Monitoring Layer (`runtime/monitoring/`), Security Layer (`runtime/security/`) y Tasks (`runtime/tasks/`).

## 3. Reglas de Diseño e Interfaz (UI / UX)
- **Fuente de verdad visual:** `src/constants/theme.ts` (`TOKENS`, paletas clara/oscura/alto contraste, tipografía Inter 400/500/600) y primitivas compartidas en `src/components/ui/` (`Card`, `GroupedCard`/`SettingsGroup`, `DetailRow`/`SettingsRow`, `SegmentedControl`, `StepperRow`, `ModalShell`, `SlideToConfirm`).
- **Estados obligatorios:** Toda pantalla interactiva debe contemplar estado normal, carga, vacío y error.
- **Consistencia:** Reutilizar componentes y tokens existentes antes de crear duplicados.

## 4. Reglas de Trabajo y Auditoría
- **Cero suposiciones:** No asumir requisitos, esquemas o comportamientos no confirmados; inspeccionar archivos o pedir confirmación explícita cuando falte certeza.
- **Alcance acotado:** Modificar únicamente los archivos necesarios para la tarea solicitada.
- **Cambios sensibles:** Solicitar confirmación previa antes de alterar esquemas de datos, reglas de negocio o configuraciones críticas.
- **Definition of Done (DoD):** Un cambio solo se considera terminado cuando compila/ejecuta sin errores (`npm run gm` / `npm test`), cubre los estados requeridos y queda verificado (prueba automatizada o revisión manual documentada).

## 5. Sincronización de Documentación (`PROJECT_STATE.md` y `CHANGELOG.md`)
1. **Trabajo en curso (`PROJECT_STATE.md`):** Registrar aquí tareas activas, avance de diseño/funciones, pruebas y errores abiertos. Nunca marcar como verificado sin evidencia.
2. **Cierre de tarea (`PROJECT_STATE.md` -> `CHANGELOG.md`):** Al verificar un cambio, mover su resumen a `[Sin publicar]` en `CHANGELOG.md` y actualizar o depurar el ítem en `PROJECT_STATE.md`.
3. **Cierre de versión (`vX.Y.Z`):** Agrupar `[Sin publicar]` bajo la nueva versión con fecha y **Métricas y Verificación de Entrega**; limpiar de `PROJECT_STATE.md` los ítems ya cerrados.
4. **Verdad en el código:** Si hay diferencia entre el código/archivos reales y `PROJECT_STATE.md`, prevalece la evidencia del código y se actualiza `PROJECT_STATE.md` de inmediato.
