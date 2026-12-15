# AGENT.md

## 1. Propósito y Alcance
- **Proyecto:** Dual Tracker (`BDevDPaz/dual-tracker`, paquete `com.bdevdpaz.dualtracker`).
- **Objetivo actual:** Consolidar `1.0.0-rc.1` (cierre de acta de pruebas en dispositivo `docs/testing/PRUEBAS_RC1.md` y validación visual en claro/oscuro/alto contraste; `DT-04` ya cerrado en código y publicado en `docs/privacy.html` y `docs/terms.html`).
- **Fuera de alcance:** Backend/portal remoto v2.0 (`DT-10`), autoridad externa de tiempo (TSA/RFC 3161) y reglas o flujos fuera del alcance de `1.0.0-rc.1`.

## 2. Arquitectura y Convenciones Técnicas
- **Stack principal:** TypeScript, Expo SDK 54 (`expo ~54.0.35`), React Native `0.81.5`, Expo Router, SQLite local en modo `WAL` (`expo-sqlite`), cifrado de campos AES-GCM / firmas Ed25519 (`@noble/ciphers`, `@noble/ed25519`, `@noble/hashes`), Jest (`jest --runInBand --watchman=false`) y EAS Build.
- **Estructura de carpetas:** Pantallas en `app/`; documentación en `docs/` (`architecture/`, `audits/`, `guides/`, `testing/`, más `BUILD.md`, `DEUDA_TECNICA.md`, `privacy.html` y `terms.html` en la raíz de `docs/`); componentes UI, bloques, modales, soporte, marca, trazo, feedback, legal y sitios en `src/components/`; dominio, aplicación, evidencia, persistencia y runtime en `src/services/`; contratos, puertos de componentes (`componentPorts.ts`), hooks, selectores, refresco (`refresh/`) y store en `src/core/`; copias y legal en `src/i18n/`; utilidades en `src/utils/`; módulos nativos en `modules/`.
- **Convenciones:** TypeScript estricto (`tsc --noEmit`), ESLint (`expo lint`), auditoría de tema (`npm run audit:theme`), fechas (`npm run check:dates`), libro `ledger_entries` append-only protegido por triggers SQLite, autoridad única de tiempo en `TimeAuthorityService`, y prohibición de mutar hechos históricos o mezclar calidad GPS con cálculo de nómina.
- **Vocabulario de runtime (D3):** `RuntimeSupervisor` (`src/services/runtime/supervisor/`), Recovery Layer (`runtime/recovery/`), Health Layer (`runtime/health/`), Monitoring Layer (`runtime/monitoring/`), Security Layer (`runtime/security/`) y Tasks (`runtime/tasks/`).

## 3. Reglas de Diseño e Interfaz (UI / UX)
- **Fuente de verdad visual:** `src/constants/theme.ts` (`TOKENS`, paletas clara/oscura/alto contraste, tipografía Inter 400/500/600) y primitivas compartidas en `src/components/ui/` (`Card`, `GroupedCard`/`SettingsGroup`, `DetailRow`/`SettingsRow`, `IconBox`, `SegmentedControl`, `StepperRow`, `ModalShell`, `SlideToConfirm`).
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
