# UI Architecture Audit

Repositorio: BDevDPaz/dual-tracker
Rama: main
Commit auditado: d296f88ea0b5a87ef274ef1d3d7110ba76a06fe8
Fecha: 2026-12-07
Auditor: Gemini
Estado: VIGENTE

---

> **Línea base:** Informe *"Auditoría nocturna — Dual Tracker — 2026-12-06"* (`d296f88ea0b5a87ef274ef1d3d7110ba76a06fe8`).
> **Alcance:** `app/` (38 archivos: 29 pantallas/rutas y 9 layouts/auxiliares), `src/components/` (87 archivos), `src/constants/theme.ts`, `src/core/hooks/`, `src/utils/`.
> **Nota metodológica:** Auditoría estática sin modificación de código de producto, complementaria a la auditoría del 2026-12-06. Todas las métricas, rutas, líneas y dependencias provienen de inspección directa del árbol en `d296f88`.

---

## 1. Resumen Ejecutivo

El sistema visual de Dual Tracker cuenta con una base sólida en tokens de color (`audit:theme` reporta 0 hex/paletas estáticas en UI) y un cascarón modal centralizado (`ModalShell`, 399 líneas). Sin embargo, el crecimiento iterativo de la aplicación generó **deuda estructural significativa** en tres frentes:

1. **Incumplimiento sistemático de estados de error (`AGENT.md` §3):** 7 de las 9 pantallas que ejecutan `useQuery(...)` ignoran `.error`, `ScreenStatusBanner` ni siquiera modela el estado `"error"` en `ScreenStatus`, y pantallas centrales como `history.tsx`, `reports.tsx`, `settings.tsx` y `health.tsx` carecen de estado de error de consulta.
2. **Acoplamiento de capas y gigantismo de componentes:** `AdminZonePanel.tsx` alcanza 775 líneas, `settings.tsx` 720 líneas e `index.tsx` 701 líneas. Además, 5 componentes visuales (`ErrorBoundary`, `EditSessionModal`, `LunchModal`, `OrphanReviewCard`, `SessionListItem`, `FeedbackBridge`) importan directamente servicios de Persistencia, Dominio, Evidencia o Runtime (10 violaciones de capa).
3. **Erosión parcial del Design System y duplicación:** Aunque los colores están tokenizados, persisten 7 usos de `fontWeight` literal (incluyendo `"700"`, inexistente en Inter 400/500/600), 3 de `fontFamily: "monospace"`, 6 duplicaciones de `iconWrap` con dimensiones fijas (`32`/`34` dp) y múltiples componentes solapados (`Row` vs `KeyValueRow` vs `SettingsRow`, `LoadingOverlay` vs `LoadingState`, `NotFoundState` vs `EmptyState`, 5 modales inline).

| Dimensión | Score | Diagnóstico sintético |
| --- | --- | --- |
| **Score arquitectónico** | **6.5 / 10** | 0 ciclos de importación y buena separación en `core/selectors`, pero 10 violaciones de capa en UI, 3 archivos > 700 líneas y lógica de negocio en modales (`EditSessionModal`, `LunchModal`). |
| **Score visual** | **8.0 / 10** | Paletas clara/oscura/alto contraste bien resueltas (`useTheme`), `ModalShell` robusto en teclado y `SafeAreaView`. Penalizado por `fontWeight` sintéticos en Android, `"monospace"` sin token y `LoadingOverlay` con animación/modal propio. |
| **Score de reutilización** | **7.0 / 10** | Primitivas base (`Button`, `Card`, `Input`, `SettingsRow`, `ModalShell`) bien adoptadas, pero coexisten variantes redundantes (`Row`, `KeyValueRow`, `DailySummaryBlock`, `NotFoundState`, `LoadingOverlay`) y 69 símbolos exportados sin uso en producción. |
| **Score de consistencia** | **6.0 / 10** | Solo 2 de 9 pantallas `useQuery` manejan `.error`; `settings.tsx` no valida hidratación; 5 flujos definen `<ModalShell>` inline en lugar de reutilizar `ConfirmActionModal` o modales dedicados; headers inconsistentes en stacks secundarios. |

**Estado general:** **Funcional pero con deuda estructural media-alta en capa de presentación.**

---

## 2. Inventario de Screens (`app/`)

Las 29 rutas interactivas/informativas y 9 archivos de layout/sistema en `app/`:

### Pantallas principales (`(tabs)/`, `(boot)/`, `(onboarding)/`)

| Screen | Ubicación | Responsabilidad | Dependencias clave | Problemas detectados | Nivel | Acción recomendada |
| --- | --- | --- | --- | --- | --- | --- |
| **TodayScreen** | `app/(tabs)/index.tsx` (701 L) | Jornada activa, fichaje, pausas, traslados, alertas GPS, resumen diario | `OperationalHeroCard`, `LiveShiftPanel`, `DailySummaryBlock`, `GpsExceptionCard`, `SessionTimeline`, `OrphanReviewCard`, 6 modales + `<ModalShell>` inline, `useQuery` | **Tamaño excesivo (701 L)**; `useQuery` sin `.error` (`QErr:0`); sin estado loading explícito; `<ModalShell>` inline de confirmación; mezcla orquestación de intents con UI | **Crítico** | Extraer hooks/subcomponentes por estado de jornada (`ActiveShiftView`, `IdleShiftView`) y manejar `.error` en `useQuery`. |
| **HistoryScreen** | `app/(tabs)/history.tsx` (257 L) | Historial semanal/completo filtrable por integridad y rollup semanal | `ScreenContainer`, `PageHeader`, `SummaryCard`, `GroupedCard`, `DetailRow`, `SegmentedControl`, `SessionListItem`, `AlertCenter`, `ScreenStatusBanner`, `VmacSheet` | **Sin estado de error** (`AGENT.md` §3); solo usa `AlertCenter` para conflictos de dominio, no fallos de carga/selector | **Crítico** | Agregar manejo de error y estado `error` en `ScreenStatusBanner`. |
| **ReportsScreen** | `app/(tabs)/reports.tsx` (585 L) | Rango libre, vista previa semanal, sellado, exportación ZIP/PDF/CSV | `ScreenScroll`, `PageHeader`, `SegmentedControl`, `DocumentPreviewWidget`, `ExportStatusCard`, `PayrollReportActions`, `BackupAdviceCard`, `LoadingOverlay`, `ShareNotLatestModal`, `ConfirmActionModal`, `useQuery` | `useQuery` (`preview`, `freshness`) **ignora `.error`**; `status` omite estado de error; único consumidor de `LoadingOverlay` (duplicado modal); **585 L** de densidad alta | **Crítico** | Manejar `preview.error` / `freshness.error` con banner de error + reintento; reemplazar `LoadingOverlay` por estado estándar o `ModalShell`. |
| **SettingsScreen** | `app/(tabs)/settings.tsx` (720 L) | Perfil trabajador, empresa, tarifas, preferencias, legal, backups, zona admin | `ScreenScroll`, `PageHeader`, `SegmentedControl`, `SettingsGroup`, `SettingsRow`, `Input`, `Chip`, `AdminZonePanel`, `BackupSection`, `ConsentActions`, `ThemeSwitch`, `LanguageSwitch` | **Tamaño excesivo (720 L)**; **sin estado loading (`selectIsHydrated`), empty ni error**; `width: 54, height: 54` hardcoded (`:702-703`) | **Crítico** | Verificar `selectIsHydrated` al inicio, extraer formulario de Trabajador a `WorkerSettingsPanel` y tokenizar dimensiones de preview. |
| **HydratingScreen** | `app/(boot)/hydrating.tsx` (69 L) | Arranque, hidratación inicial de SQLite y recuperación ante fallo | `AppBrandTitle`, `Button`, `HelpButton`, `useWorkTracker` | No usa `ScreenContainer` (usa `SafeAreaView` directo), aunque maneja `bootError` y loading | **Menor** | Alinear contenedor con `ScreenContainer` para consistencia de padding responsivo. |
| **WelcomeScreen** | `app/(onboarding)/welcome.tsx` (38 L) | Bienvenida, selección de idioma y tema | `ScreenScroll`, `AppBrandTitle`, `Card`, `ThemeSwitch`, `LanguageSwitch`, `Button` | Solo flujo estático (sin loading/error); doble `SafeAreaView` heredado de `(onboarding)/_layout.tsx` | **Menor** | Revisar doble `SafeAreaView` entre `(onboarding)/_layout.tsx` y `ScreenScroll`. |
| **DisclosureScreen** | `app/(onboarding)/disclosure.tsx` (116 L) | Aviso legal y consentimiento inicial | `DisclosureContent`, `Button`, `HelpButton`, `<ModalShell>` inline | **No usa `ScreenContainer`/`ScreenScroll`** (usa `View` + `ScrollView` directo); `<ModalShell>` inline para rechazo; sin error state si falla `acceptDisclosure` | **Importante** | Envolver en `ScreenContainer`, extraer modal de rechazo a `ConfirmActionModal` y mostrar error si falla guardado. |
| **PermissionsScreen** | `app/(onboarding)/permissions.tsx` (81 L) | Flujo guiado de permisos OS | `PermissionsStep`, `HelpButton` | **No usa `ScreenContainer`** directamente; sin estado loading/error propio si falla chequeo de permisos | **Importante** | Delegar error/loading de permisos de forma explícita y envolver en `ScreenContainer`. |
| **ProfileScreen** | `app/(onboarding)/profile.tsx` (114 L) | Captura inicial de nombre y tarifa base | `ScreenScroll`, `Card`, `Input`, `StepperRow`, `Button`, `HelpButton` | Sin estado empty/error de persistencia visible más allá de validación de campo; doble `SafeAreaView` por layout padre | **Menor** | Mostrar error de guardado si falla la mutación inicial. |
| **ReadyScreen** | `app/(onboarding)/ready.tsx` (121 L) | Confirmación final de onboarding y primer sitio opcional | `ScreenScroll`, `Card`, `SettingsGroup`, `SettingsRow`, `Button`, `HelpButton` | Sin estado de error si falla `COMPLETE_ONBOARDING` | **Menor** | Capturar fallo de `emit` con banner de error inline. |

### Pantallas de detalle, reportes, sitios, soporte y sistema

| Screen | Ubicación | Responsabilidad | Dependencias clave | Problemas detectados | Nivel | Acción recomendada |
| --- | --- | --- | --- | --- | --- | --- |
| **PeriodReportScreen** | `app/report/[periodId].tsx` (235 L) | Vista previa de nómina semanal y acciones de exportación | `ScreenScroll`, `Section`, `PeriodAuditSection`, `PayrollReportActions`, `NotFoundState`, `ScreenStatusBanner`, `useQuery` | Cumple `loading`, `empty` (`NotFoundState`) y `error` (`preview.error`) — **referente positivo** | **Menor** | Usar como patrón de referencia para `reports.tsx` y `pack/[packId].tsx`. |
| **PackDetailScreen** | `app/report/pack/[packId].tsx` (233 L) | Detalle de expediente sellado, hash, QR, compartir y verificar | `ScreenScroll`, `Section`, `SealAnimation`, `StatusPill`, `BackupAdviceCard`, `ShareNotLatestModal`, `NotFoundState`, `useQuery` | `useQuery` **ignora `.error`** (`QErr:0`); `fontFamily: "monospace"` hardcoded (`:230`) | **Importante** | Manejar `.error` de `useQuery` y reemplazar `"monospace"` por token `FONT.mono`. |
| **SessionDetailScreen** | `app/session/[id].tsx` (323 L) | Detalle de sesión, edición, borrado, notas, timeline, auditoría | `ScreenScroll`, `OrphanReviewCard`, `SessionTimeline`, `IntegrityBadge`, `AlertCenter`, `VmacSheet`, `NotFoundState`, `LoadingState`, 3 modales, `useQuery` | `useQuery` **ignora `.error`** (`QErr:0`); maneja `LoadingState` y `NotFoundState`, pero no errores de consulta | **Importante** | Agregar renderizado de error cuando falle `useQuery`. |
| **SessionAuditScreen** | `app/session/[id]/audit.tsx` (67 L) | Auditoría de asientos criptográficos de una sesión | `ScreenScroll`, `SessionAuditView`, `NotFoundState`, `ScreenStatusBanner`, `useQuery` | Cumple `loading`, `empty` y `error` (`QErr:1`) | **Menor** | Sin problemas mayores; buen patrón minimalista. |
| **SessionTraceScreen** | `app/session/[id]/trace.tsx` (176 L) | Traza espacial y mapa local de una sesión | `ScreenScroll`, `TracePlane`, `Chip`, `AlertCenter`, `NotFoundState`, `ScreenStatusBanner`, `useQuery` | `useQuery` **ignora `.error`** (`QErr:0`); `iconWrap` con `width: 32, height: 32, borderRadius: TOKENS.radius.sm + 2` hardcoded (`:172`) | **Importante** | Manejar `.error` en `useQuery` y unificar `iconWrap` en primitiva `IconBox`. |
| **SitesListScreen** | `app/sites/index.tsx` (133 L) | Lista de sitios de trabajo guardados y archivados | `ScreenContainer`, `GroupedCard`, `DetailRow`, `EmptyState`, `ScreenStatusBanner`, `Button` | Sin estado de error si falla `useWorkTracker` / acción de archivo; `iconWrap` `34x34` + `radius.sm + 2` hardcoded (`:128`) | **Menor** | Unificar `iconWrap` y contemplar banner de error ante fallos de carga. |
| **SiteNewScreen** | `app/sites/new.tsx` (131 L) | Creación de nuevo sitio con GPS actual y radio | `ScreenScroll`, `Card`, `Input`, `SiteRadiusField`, `Button` | Sin estado loading inicial ni banner de error si falla `CREATE_SITE` o GPS | **Importante** | Mostrar `Banner` de error ante fallo de GPS/creación. |
| **SiteDetailScreen** | `app/sites/[id].tsx` (250 L) | Edición, reubicación GPS, historial de visitas y archivo de sitio | `ScreenScroll`, `Card`, `Input`, `SiteRadiusField`, `SessionListItem`, `ConfirmActionModal`, `NotFoundState` | Sin estado de error explícito para fallos de consulta/mutación | **Menor** | Agregar feedback de error inline en mutaciones de sitio. |
| **SupportIndexScreen** | `app/support/index.tsx` (190 L) | Centro de ayuda, guías, diagnóstico y modo práctica | `ScreenScroll`, `GroupedCard`, `DetailRow`, `PermissionGuidancePanel`, `LanguageSwitch`, `Button` | Sin estado loading ni error si falla la exportación de diagnóstico | **Menor** | Mostrar estado de error si falla exportación de diagnóstico. |
| **SupportGuideScreen** | `app/support/guide/[id].tsx` (68 L) | Visor de guía paso a paso (`Walkthrough`) | `ScreenScroll`, `Walkthrough`, `NotFoundState`, `LanguageSwitch` | Sin `headerRight` (`HelpButton`) en `_layout.tsx`; sin loading (datos estáticos) | **Menor** | Estandarizar `headerRight` en `support/_layout.tsx` si aplica. |
| **SupportPracticeScreen** | `app/support/practice.tsx` (198 L) | Simulador de práctica sin afectar libro real | `ScreenScroll`, `PracticeWatermark`, `StatusPill`, `IntegrityBadge`, `SealAnimation`, `Button` | Usa estado local en memoria; maneja errores de práctica, pero sin loading | **Menor** | Correcto para modo sandbox; verificar contraste de `PracticeWatermark`. |
| **SystemHealthScreen** | `app/system/health.tsx` (385 L) | Salud operativa, permisos, batería, integridad, diagnóstico | `ScreenScroll`, `GroupedCard`, `HealthRow`, `PermissionGuidancePanel`, `Row`, `Button`, `useQuery` | **385 L**; `useQuery` **ignora `.error`** (`QErr:0`); **sin estado loading ni empty**; único consumidor de `Row.tsx` | **Importante** | Manejar loading/error en `useQuery` y migrar `Row` a `DetailRow` o primitiva unificada. |
| **SystemConflictScreen** | `app/system/conflict.tsx` (246 L) | Resolución guiada de jornadas en `CONFLICT` | `ScreenScroll`, `IntegrityBadge`, `EmptyState`, `EditSessionModal`, `ConfirmActionModal`, `<ModalShell>` inline | Sin estado loading ni error; define `<ModalShell>` inline para split en vez de un modal dedicado | **Importante** | Extraer modal de split y agregar estado loading/error si la resolución falla. |
| **LegalDisclosureScreen** | `app/legal/disclosure.tsx` (67 L) | Lectura y gestión de consentimiento legal | `ScreenScroll`, `DisclosureContent`, `ConsentActions` | Solo lectura/acciones; sin estado loading/error propio | **Menor** | Añadir fallback si `ConsentActions` falla. |
| **LegalRetentionScreen** | `app/legal/retention.tsx` (20 L) | Política de retención de datos | `ScreenScroll`, `DisclosureContent` | Pantalla estática de solo lectura (sin estados requeridos) | **Menor** | Sin problemas. |
| **RootIndex** | `app/index.tsx` (24 L) | Redirección inicial según ruta de arranque | `Redirect`, `resolveInitialRoute` | Sin UI propia; delega en `(boot)/hydrating` o `(tabs)` | **Menor** | Sin problemas. |
| **NotFoundScreen** | `app/+not-found.tsx` (26 L) | Fallback 404 de Expo Router | `ScreenContainer`, `NotFoundState` | Solo estado vacío/404; correcto para ruta inexistente | **Menor** | Sin problemas. |

**Layouts (`_layout.tsx` y `+html.tsx`):**
- `app/_layout.tsx` (128 L): Monta `SafeAreaProvider`, `ThemeProvider`, `ToastProvider`, `ErrorBoundary`, `FeedbackBridge` y `RootStack`. Correcto.
- `app/(boot)/_layout.tsx` (8 L), `app/(onboarding)/_layout.tsx` (61 L), `app/(tabs)/_layout.tsx` (98 L), `app/legal/_layout.tsx` (19 L), `app/report/_layout.tsx` (19 L), `app/session/_layout.tsx` (21 L), `app/sites/_layout.tsx` (20 L), `app/support/_layout.tsx` (28 L), `app/system/_layout.tsx` (20 L), `app/+html.tsx` (27 L).
- **Inconsistencia en headers:** `report`, `session` y `system` usan `HeaderActions` (salud + ayuda); `legal`, `sites` y `support` usan solo `HelpButton`; `support/guide/[id]` no tiene `headerRight`. En `(onboarding)/_layout.tsx`, el `<SafeAreaView>` exterior envuelve pantallas que ya usan `ScreenScroll` con `SafeAreaView`/insets, generando riesgo de doble padding seguro.

---

## 3. Inventario de Modals (`src/components/modals/` + modales inline)

Todos los modales funcionales usan `ModalShell` como base, excepto `LoadingOverlay` (que usa `<Modal>` directo) y `FeedbackBridge` (que combina `ModalShell` con `Alert.alert`).

| Modal | Archivo | Invocadores | Duplicidades | Problemas detectados | Recomendación |
| --- | --- | --- | --- | --- | --- |
| **ModalShell** *(base)* | `src/components/ui/ModalShell.tsx` (399 L) | 18 archivos (todos los modales + 5 inline) | `LoadingOverlay` duplica `<Modal>` + backdrop propio | **Línea 112:** `iconSize: 28` hardcoded en lugar de `ICON.xxl` (`28`). Maneja bien `SafeAreaView`, `KeyboardAvoidingView`, `useKeyboardInset`, `BlockingModals`, `ReduceMotion` y `accessibilityRole="header"`. | Reemplazar `28` por `ICON.xxl`. |
| **ConfirmActionModal** | `src/components/modals/ConfirmActionModal.tsx` (82 L) | `index.tsx`, `reports.tsx`, `sites/[id].tsx`, `conflict.tsx`, `AdminZonePanel.tsx`, `BackupSection.tsx`, `ConsentActions.tsx` | Solapado por 4 `<ModalShell>` inline que hacen confirmaciones similares | Excelente abstracción reutilizable (soporta `requireSwipe` con `SlideToConfirm` y tonos `danger`/`warning`/`success`). | Adoptar este componente en lugar de los `<ModalShell>` inline de confirmación. |
| **DeleteSessionModal** | `src/components/modals/DeleteSessionModal.tsx` (133 L) | `app/session/[id].tsx` | Comparte estructura visual con `ConfirmActionModal` + desbloqueo PIN/biometría | **Bug UX:** `onUnlockPin` devuelve `Promise<boolean>`, pero si retorna `false` (PIN incorrecto) **no muestra `error` en el `Input` ni feedback**; solo permanece bloqueado en silencio. | Agregar estado local de error en `Input` cuando `onUnlockPin` devuelva `false`. |
| **AddNoteModal** | `src/components/modals/AddNoteModal.tsx` (79 L) | `index.tsx`, `session/[id].tsx`, `EditSessionModal.tsx` | Ninguna | No pasa `accessibilityLabel` explícito al botón de envío más allá del label; depende de `ModalShell` para teclado. | Mantener; verificar foco automático al abrir. |
| **EditSessionModal** | `src/components/modals/EditSessionModal.tsx` (178 L) | `app/session/[id].tsx`, `app/system/conflict.tsx` | Ninguna | **Violación de capas (3 imports):** importa `PayrollEngineService`, `TimeAuthorityService` y `sessionTimeGuard` directamente en el modal. | Mover cálculo de preview de nómina y validación temporal a un selector/hook en `src/core/`. |
| **LunchModal** | `src/components/modals/LunchModal.tsx` (234 L) | `app/(tabs)/index.tsx` | Mezcla 3 flujos distintos (`close`, `supervisor`, `done`) en un solo archivo | **Violación de capas (2 imports):** importa `TimeAuthorityService` y `sessionTimeGuard`. Alta complejidad por unión discriminada de 3 modos. | Dividir en `LunchCloseModal` y `LunchSupervisorModal` (o extraer validación fuera de UI). |
| **DailySetupModal** | `src/components/modals/DailySetupModal.tsx` (242 L) | `app/(tabs)/index.tsx` | Ninguna | Tamaño elevado (242 L) con selección de sitio + confirmación. | Revisar si la selección de sitio puede extraerse a un subcomponente. |
| **ExitDetectionModal** | `src/components/modals/ExitDetectionModal.tsx` (69 L) | `app/(tabs)/index.tsx`, `FeedbackBridge.tsx` | Ninguna | Correcto; usa `tone="warning"` y `SelectableCard`. | Mantener. |
| **PauseKindModal** | `src/components/modals/PauseKindModal.tsx` (53 L) | `app/(tabs)/index.tsx` | Ninguna | Limpio y conciso. | Mantener. |
| **ShareNotLatestModal** | `src/components/modals/ShareNotLatestModal.tsx` (76 L) | `app/(tabs)/reports.tsx`, `app/report/pack/[packId].tsx` | Podría parametrizarse sobre `ConfirmActionModal` con 2 acciones primarias, aunque tiene 3 opciones | Correcto; `tone="warning"`. | Mantener por su flujo específico de elegir versión vs última. |
| **VmacSheet** | `src/components/ui/VmacSheet.tsx` (30 L) | `history.tsx`, `reports.tsx`, `session/[id].tsx` | Wrapper fino sobre `ModalShell` | Ubicado en `ui/` en lugar de `modals/`, aunque es un modal informativo. | Mover a `src/components/modals/` o documentar como sheet compartido. |
| **LoadingOverlay** | `src/components/ui/LoadingOverlay.tsx` (177 L) | `app/(tabs)/reports.tsx` | Duplica `<Modal>` + backdrop fuera de `ModalShell`; solapa con `LoadingState` | Usa `animationType="fade"` nativo en vez de Reanimated (`ModalShell`), sin `statusBarTranslucent`, sin `BlockingModals`, y con `width/height` `36`/`56` y `borderWidth: 3` hardcoded. | Deprecar o migrar su único uso en `reports.tsx` a `LoadingState` / `ModalShell`. |
| **Modales inline (`<ModalShell>`)** | `disclosure.tsx`, `index.tsx`, `conflict.tsx`, `PermissionsStep.tsx`, `FeedbackBridge.tsx` | Cada archivo respectivo | Duplican confirmaciones/alertas que ya resuelve `ConfirmActionModal` | `FeedbackBridge.tsx` mezcla `ModalShell` con `Alert.alert` nativo; los demás fragmentan el inventario modal. | Consolidar confirmaciones inline en `ConfirmActionModal` o extraer modales nombrados a `src/components/modals/`. |

---

## 4. Inventario de Componentes (`src/components/`)

### 4.1 Primitives (`src/components/ui/` y `src/components/brand/`)

| Primitive | Archivo | Consumidores | Duplicados potenciales | Problemas detectados |
| --- | --- | --- | --- | --- |
| **Button** / `PrimaryButton` | `src/components/ui/Button.tsx` (249 L) | 36 archivos | Ninguno | Completa: variantes `primary`, `secondary`, `ghost`, `danger`, `warning`, `success`; soporta `disabled`, `isLoading`, `accessibilityState`, `reduceMotion`. |
| **Card** (+ `CardHeader`) | `src/components/ui/Card.tsx` (96 L) | 21 archivos | Ninguno | **`CardHeader` exportado tiene 0 consumidores** (código muerto). `width: 36, height: 36, borderWidth: 1.5` hardcoded (`:86-89`). |
| **Input** (`FormField`) | `src/components/ui/Input.tsx` (237 L) | 18 archivos | Alias `FormField` en `index.ts` | Completa: soporta `error`, `helperText`, `focusOutline`, `KeyboardScrollContext`, accesibilidad. `letterSpacing: 1` hardcoded (`:218`). |
| **ScreenContainer** (`Screen`) | `src/components/ui/ScreenContainer.tsx` (76 L) | 38 archivos | Alias `Screen` en `index.ts` | Exporta `SCREEN_PADDING` sin uso externo; maneja `SafeAreaView` y ancho legible en tablet. |
| **ScreenScroll** | `src/components/ui/ScreenScroll.tsx` (104 L) | 20 archivos | Combina `ScreenContainer` + `ScrollView` | Bien estructurado con `KeyboardScrollProvider` y footer fijo. |
| **Chip** | `src/components/ui/Chip.tsx` (70 L) | 4 archivos | Similar visualmente a `StatusPill` en modo estático | Soporta `selected` y `accessibilityRole`; verificar estilo visual de `disabled` si se amplía uso. |
| **StatusPill** | `src/components/ui/StatusPill.tsx` (94 L) | 7 archivos | `IntegrityBadge` (semántica específica) | `minHeight: 22` hardcoded (`:79`); exporta `toneColors` sin uso externo. |
| **IntegrityBadge** | `src/components/ui/IntegrityBadge.tsx` (72 L) | 6 archivos | `StatusPill` | `letterSpacing: 0.5` hardcoded (`:71`). Buena accesibilidad. |
| **Row** | `src/components/ui/Row.tsx` (36 L) | **1 archivo** (`health.tsx`) | `KeyValueRow`, `SettingsRow` | Infrautilizada (1 consumidor); solo envuelve `flexDirection: "row"` con `gap` y `wrap`. |
| **Section** | `src/components/ui/Section.tsx` (40 L) | 7 archivos | `SettingsGroup` (para listas con bordes) | `letterSpacing: 1.5` hardcoded (`:37`). |
| **GlassSurface** | `src/components/ui/GlassSurface.tsx` (38 L) | 2 (`ModalShell`, `OperationalHeroCard`) | Ninguno | Exporta `BLUR_SUPPORTED` sin uso externo. |
| **Skeleton** | `src/components/ui/Skeleton.tsx` (46 L) | 1 (`LoadingState`) | Ninguno | Solo usado por `LoadingState`; soporta `reduceMotion`. |
| **SealAnimation** | `src/components/ui/SealAnimation.tsx` (56 L) | 2 (`pack/[packId].tsx`, `practice.tsx`) | Ninguno | Cumple `useTheme` y accesibilidad. |
| **PracticeWatermark** | `src/components/ui/PracticeWatermark.tsx` (30 L) | 1 (`practice.tsx`) | Ninguno | `letterSpacing: 6` hardcoded (`:26`). |
| **ArrivalMark / PinClockMark** | `src/components/brand/*.tsx` (79 L / 46 L) | 6 / 3 archivos | Ninguno | Bien encapsulados usando `paths.ts` y `useTheme`. |

### 4.2 Molecules

| Molecule | Archivo | Consumidores | Acoplamientos | Problemas detectados |
| --- | --- | --- | --- | --- |
| **PageHeader** (`Header`) | `src/components/ui/PageHeader.tsx` (176 L) | 5 archivos (4 tabs + `health`) | `HelpButton`, `useTheme`, `useRouter` | Bien diseñado, accesible; no usado en stacks secundarios (usan header nativo). |
| **SettingsGroup** (`GroupedCard`) | `src/components/ui/SettingsGroup.tsx` (122 L) | 21 archivos | `useTheme`, `Card` | Alias `GroupedCard` en `index.ts`. Buena reutilización. |
| **SettingsRow** (`DetailRow`) | `src/components/ui/SettingsRow.tsx` (182 L) | 22 archivos | `useTheme`, `Ionicons` | **Violación DS:** `fontFamily: "monospace"` (`:181`), `fontWeight: "500"` (`:173`), `width: 34, height: 34` (`:163-164`). |
| **StepperRow** | `src/components/ui/StepperRow.tsx` (140 L) | 2 (`profile.tsx`, `AdminZonePanel.tsx`) | `useTheme`, `Ionicons` | **Violación DS:** `fontWeight: "500"` (`:123`), `width: 34/36, height: 34/36` (`:116-117, 127-128`). |
| **SegmentedControl** | `src/components/ui/SegmentedControl.tsx` (127 L) | 5 archivos | `useTheme`, `motion` | Soporta `scrollable`, `disabled` y accesibilidad. |
| **SelectableCard** | `src/components/ui/SelectableCard.tsx` (85 L) | 5 archivos (modales) | `useTheme`, `Card` | Consistente; soporta `selected`, `disabled`, accesibilidad. |
| **Banner** | `src/components/ui/Banner.tsx` (64 L) | 4 archivos | `useTheme`, `Ionicons` | Base limpia para alertas inline; falta variante específica de error recuperable con acción explícita. |
| **AlertCenter** | `src/components/ui/AlertCenter.tsx` (67 L) | 3 archivos | `Banner` | Agrupa banners de alerta correctamente. |
| **EmptyState** | `src/components/ui/EmptyState.tsx` (97 L) | 6 archivos | `Button`, `useTheme` | `maxWidth: 320` hardcoded (`:95`). |
| **NotFoundState** | `src/components/ui/NotFoundState.tsx` (31 L) | 7 archivos | `EmptyState` | Wrapper fino sobre `EmptyState` con botón fijo "Volver". Útil para estandarizar 404 de entidades. |
| **LoadingState** | `src/components/ui/LoadingState.tsx` (26 L) | 4 archivos | `Skeleton`, `useTheme` | Limpio y accesible. |
| **ScreenStatusBanner** | `src/components/blocks/ScreenStatusBanner.tsx` (28 L) | 12 archivos | `Banner`, `LoadingState`, `EmptyState` | **Brecha crítica:** `ScreenStatus` solo acepta `loading \| empty \| degraded \| conflict \| ready`; **no tiene `"error"`**. |
| **SummaryCard** | `src/components/ui/SummaryCard.tsx` (66 L) | 2 (`history.tsx`, `DailySummaryBlock`) | `Card`, `useTheme` | Limpio. |
| **DailySummaryBlock** | `src/components/ui/DailySummaryBlock.tsx` (64 L) | 2 (`index.tsx`, `LiveShiftPanel`) | `SummaryCard` | `height: 6` hardcoded en barra de progreso (`:58`). |
| **SlideToConfirm** | `src/components/ui/SlideToConfirm.tsx` (234 L) | 3 modales | `react-native-gesture-handler`, `Reanimated`, `ModalShell` | Robusto, accesible (`accessibilityActions`), respeta `reduceMotion`. |
| **KeyValueRow** | `src/components/blocks/KeyValueRow.tsx` (24 L) | 2 (`settings.tsx`, `AdminZonePanel`) | `useTheme` | **Duplicado parcial de `DetailRow` (`SettingsRow`)**; `fontFamily: "monospace"` hardcoded (`:23`). |
| **HealthRow** | `src/components/blocks/HealthRow.tsx` (62 L) | 1 (`health.tsx`) | `useTheme`, `Ionicons` | **Violación DS:** `fontWeight: "500"` (`:59`), `iconWrap` `34x34` + `radius.sm + 2` (`:56`). |
| **SiteRadiusField** | `src/components/sites/SiteRadiusField.tsx` (26 L) | 2 (`sites/new.tsx`, `sites/[id].tsx`) | `Input`, `Chip` | Limpio, pero carece de `useTheme` directo (delega en `Input`). |
| **HelpButton / LanguageSwitch / ThemeSwitch / ScreenTips / Walkthrough** | `src/components/support/*.tsx` | 1–16 archivos | `ThemeContext`, `i18n`, `Walkthrough` | `ThemeSwitch.tsx` tiene `fontWeight: "600"` (`:133`), `borderWidth: 1.5` (`:101`), `height: 52/6` (`:106, 121`). `Walkthrough.tsx` tiene `letterSpacing: 1` (`:75`). |
| **GpsExceptionCard** | `src/components/ui/GpsExceptionCard.tsx` (94 L) | 1 (`index.tsx`) | `Card`, `Button`, `gpsException.ts` | Especializado para Hoy; `gpsException.ts` concentra lógica pura de selección. |
| **ExportStatusCard / BackupAdviceCard** | `ExportStatusCard.tsx` (46 L) / `BackupAdviceCard.tsx` (42 L) | 1 / 2 archivos | `Card`, `Button`, `StatusPill` | Cohesivos; `BackupAdviceCard` bien reutilizado entre `reports.tsx` y `pack/[packId].tsx`. |

### 4.3 Organisms

| Organism | Archivo | Complejidad | Dependencias | Problemas detectados |
| --- | --- | --- | --- | --- |
| **AdminZonePanel** | `src/components/blocks/AdminZonePanel.tsx` (775 L) | **Muy Alta** (6 `useState`, 1 `useEffect`, 1 `useMemo`, lógica de PIN, biometría, flags legales, tasas, empresa) | `SettingsGroup`, `SettingsRow`, `StepperRow`, `SegmentedControl`, `Input`, `Chip`, `KeyValueRow`, `ConfirmActionModal` | **God Component (775 L)**; **sin atributos de accesibilidad (`A11y:0`)**; `fontWeight: "600"` (`:762`) y `width/height: 40` (`:745-746`) hardcoded. |
| **SessionTimeline** | `src/components/ui/SessionTimeline.tsx` (335 L) | **Alta** (reconstrucción visual de eventos y tramos) | `ArrivalMark`, `PinClockMark`, `LoadingState`, `Card` | Tamaño elevado (335 L); `fontWeight: "600"` (`:300`); exporta 5 helpers que no se usan fuera del archivo (solo en tests). |
| **SessionAuditView** | `src/components/blocks/SessionAuditView.tsx` (319 L) | **Alta** (renderiza cadena de asientos, diffs `before`/`after`, hashes) | `Card`, `IntegrityBadge`, `StatusPill`, `useTheme` | **Sin accesibilidad explícita (`A11y:0`)**; tamaño elevado (319 L). |
| **OperationalHeroCard** | `src/components/ui/OperationalHeroCard.tsx` (298 L) | **Alta** (estado en vivo, cronómetro, progreso, pulso) | `GlassSurface`, `StatusPill`, `Button` | `height: 6` hardcoded (`:282`); exporta `NARROW_WIDTH` sin uso externo. |
| **PermissionsStep** | `src/components/blocks/PermissionsStep.tsx` (294 L) | **Alta** (lista de permisos OS, modal explicativo inline) | `Card`, `Button`, `<ModalShell>` inline | Define `<ModalShell>` inline en el organismo en vez de usar un modal dedicado. |
| **TracePlane** | `src/components/trace/TracePlane.tsx` (278 L) | **Alta** (canvas SVG de coordenadas locales y puntos GPS) | `react-native-svg`, `ArrivalMark`, `Card` | Complejidad geométrica mezclada con UI; candidato a separar proyección de render. |
| **BackupSection** | `src/components/blocks/BackupSection.tsx` (262 L) | **Media-Alta** (4 `useState`, passphrase, import/export, confirmación) | `SettingsGroup`, `SettingsRow`, `Input`, `ConfirmActionModal` | **Sin accesibilidad explícita (`A11y:0`)**; exporta `BACKUP_PASSPHRASE_MIN_UI` sin uso externo. |
| **DocumentPreviewWidget** | `src/components/ui/DocumentPreviewWidget.tsx` (246 L) | **Media-Alta** (miniatura tipo papel de nómina) | `Card`, `FONT.paper*` | `height: 1` hardcoded (`:176`). |
| **LiveShiftPanel** | `src/components/ui/LiveShiftPanel.tsx` (166 L) | **Media** | `OperationalHeroCard`, `DailySummaryBlock`, `Button` | Acopla hero + resumen + acciones de turno activo. |
| **SessionListItem** | `src/components/blocks/SessionListItem.tsx` (113 L) | **Media** | `Card`, `IntegrityBadge`, `payrollDisplay.ts` | **Violación de capas:** importa `src/services/domain/payrollDisplay.ts` directamente desde un componente visual. |
| **OrphanReviewCard** | `src/components/blocks/OrphanReviewCard.tsx` (102 L) | **Media** | `Card`, `Button`, `TimeAuthorityService`, `sessionTimeGuard` | **Violación de capas (2):** importa `TimeAuthorityService` (Evidence) y `sessionTimeGuard` (Domain); `iconWrap` `34x34` + `radius.sm + 2` hardcoded (`:99`). |
| **FeedbackBridge** | `src/components/feedback/FeedbackBridge.tsx` (110 L) | **Media** | `ModalShell`, `ExitDetectionModal`, `Alert.alert`, `criticalNotices` | **Violación de capas:** importa `src/services/runtime/monitoring/criticalNotices.ts` (Runtime); mezcla `ModalShell` con `Alert.alert`. |
| **ErrorBoundary** | `src/components/feedback/ErrorBoundary.tsx` (82 L) | **Baja-Media** | `AppBrandTitle`, `Button`, `LoggingService` | **Violación de capas directa:** importa `src/services/persistence/LoggingService.ts` (Persistence) desde UI. |
| **PayrollReportActions / PeriodAuditSection / PermissionGuidancePanel** | `src/components/blocks/*.tsx` (73–86 L) | **Baja-Media** | `Button`, `Card`, `IntegrityBadge`, `permissionGuidance` | `PermissionGuidancePanel.tsx:71` usa `fontWeight: "700"` (fuera de Inter 400/500/600) y `width/height: 20` hardcoded (`:64-65`). |

---

## 5. Mapa de Arquitectura Visual (Árbol de Dependencias)

```text
app/ (Views)
├── (tabs)/index.tsx (TodayScreen)
│   ├── Organisms: OperationalHeroCard, LiveShiftPanel, OrphanReviewCard*, SessionTimeline
│   ├── Molecules: PageHeader, ScreenTips, Banner, DailySummaryBlock, GpsExceptionCard, SettingsGroup, SettingsRow
│   ├── Modals: DailySetupModal, LunchModal*, PauseKindModal, ExitDetectionModal, AddNoteModal, ConfirmActionModal, <ModalShell inline>
│   └── Primitives: ScreenScroll, Card, Button, Input, Chip, GlassSurface, ArrivalMark, PinClockMark
│
├── (tabs)/history.tsx (HistoryScreen)
│   ├── Organisms: SessionListItem*
│   ├── Molecules: PageHeader, ScreenTips, AlertCenter, SummaryCard, SettingsGroup, SettingsRow, SegmentedControl, ScreenStatusBanner
│   ├── Modals: VmacSheet
│   └── Primitives: ScreenContainer, Card, IntegrityBadge, Banner, EmptyState, LoadingState
│
├── (tabs)/reports.tsx (ReportsScreen)
│   ├── Organisms: DocumentPreviewWidget, PayrollReportActions, SessionListItem*
│   ├── Molecules: PageHeader, ScreenTips, SegmentedControl, ExportStatusCard, BackupAdviceCard, ScreenStatusBanner, SettingsGroup, SettingsRow
│   ├── Modals: ShareNotLatestModal, ConfirmActionModal, VmacSheet, LoadingOverlay
│   └── Primitives: ScreenScroll, Card, Button, Input, Section, StatusPill, PrimaryButton
│
├── (tabs)/settings.tsx (SettingsScreen)
│   ├── Organisms: AdminZonePanel, BackupSection
│   ├── Molecules: PageHeader, ScreenTips, SettingsGroup, SettingsRow, KeyValueRow, SegmentedControl, StepperRow, ConsentActions, ThemeSwitch, LanguageSwitch
│   ├── Modals: ConfirmActionModal (vía AdminZonePanel/BackupSection/ConsentActions)
│   └── Primitives: ScreenScroll, Input, Chip, StatusPill, Button
│
├── session/[id].tsx (+ audit.tsx, trace.tsx)
│   ├── Organisms: SessionTimeline, OrphanReviewCard*, SessionAuditView, TracePlane
│   ├── Molecules: AlertCenter, NotFoundState, LoadingState, ScreenStatusBanner, SettingsGroup, SettingsRow
│   ├── Modals: EditSessionModal*, DeleteSessionModal, AddNoteModal, VmacSheet
│   └── Primitives: ScreenScroll, Card, IntegrityBadge, StatusPill, Chip, ArrivalMark
│
├── report/[periodId].tsx (+ pack/[packId].tsx)
│   ├── Organisms: PeriodAuditSection, PayrollReportActions
│   ├── Molecules: ScreenTips, BackupAdviceCard, NotFoundState, ScreenStatusBanner, SettingsGroup, SettingsRow
│   ├── Modals: ShareNotLatestModal
│   └── Primitives: ScreenScroll, Section, SealAnimation, IntegrityBadge, StatusPill, Button
│
├── sites/ (index.tsx, new.tsx, [id].tsx)
│   ├── Organisms: SessionListItem*
│   ├── Molecules: SettingsGroup, SettingsRow, SiteRadiusField, EmptyState, NotFoundState, ScreenStatusBanner
│   ├── Modals: ConfirmActionModal
│   └── Primitives: ScreenContainer, ScreenScroll, Card, Input, Button
│
├── system/ (health.tsx, conflict.tsx)
│   ├── Organisms: —
│   ├── Molecules: PageHeader, HealthRow, PermissionGuidancePanel, SettingsGroup, SettingsRow, Row, EmptyState
│   ├── Modals: EditSessionModal*, ConfirmActionModal, <ModalShell inline>
│   └── Primitives: ScreenScroll, Card, IntegrityBadge, Button
│
└── (boot)/, (onboarding)/, legal/, support/
    ├── Organisms: PermissionsStep
    ├── Molecules: HelpButton, LanguageSwitch, ThemeSwitch, Walkthrough, DisclosureContent, ConsentActions, PermissionGuidancePanel, SettingsGroup, SettingsRow, StepperRow, NotFoundState
    ├── Modals: <ModalShell inline> (disclosure.tsx, PermissionsStep)
    └── Primitives: ScreenContainer, ScreenScroll, AppBrandTitle, BrandHeaderTitle, Card, Button, Input, SealAnimation, PracticeWatermark, StatusPill, IntegrityBadge

(* = componente con violación de capa hacia Domain/Evidence/Persistence/Runtime)
```

---

## 6. Hallazgos Agrupados por Severidad

### Crítico
1. **Incumplimiento generalizado de estado `error` (`AGENT.md` §3):**
   - 7 de 9 pantallas que usan `useQuery(...)` omiten `.error` (`app/(tabs)/index.tsx`, `app/(tabs)/reports.tsx`, `app/report/pack/[packId].tsx`, `app/session/[id]/trace.tsx`, `app/session/[id].tsx`, `app/system/health.tsx` — solo `app/report/[periodId].tsx` y `app/session/[id]/audit.tsx` lo implementan).
   - `src/components/blocks/ScreenStatusBanner.tsx` y `ScreenStatus` (`src/core/contracts/screen.ts`) no contemplan el estado `"error"`.
   - `app/(tabs)/history.tsx` y `app/(tabs)/settings.tsx` carecen de estado de error de carga (y `settings.tsx` tampoco valida `selectIsHydrated` para estado `loading`).
2. **Violaciones de arquitectura de capas (UI → Persistence / Domain / Evidence / Runtime):**
   - `src/components/feedback/ErrorBoundary.tsx` importa directamente `src/services/persistence/LoggingService.ts`.
   - `src/components/modals/EditSessionModal.tsx` importa `PayrollEngineService.ts` (Domain), `TimeAuthorityService.ts` (Evidence) y `sessionTimeGuard.ts` (Domain).
   - `src/components/modals/LunchModal.tsx` y `src/components/blocks/OrphanReviewCard.tsx` importan `TimeAuthorityService.ts` y `sessionTimeGuard.ts`.
   - `src/components/blocks/SessionListItem.tsx` importa `payrollDisplay.ts` (Domain).
   - `src/components/feedback/FeedbackBridge.tsx` importa `criticalNotices.ts` (Runtime).

### Importante
1. **Gigantismo y concentración de complejidad en 3 archivos clave:** `AdminZonePanel.tsx` (775 L, 6 `useState`), `app/(tabs)/settings.tsx` (720 L) y `app/(tabs)/index.tsx` (701 L) concentran demasiadas responsabilidades, dificultando pruebas aisladas y mantenimiento.
2. **Violaciones tipográficas del Design System que afectan renderizado en Android:** 7 archivos declaran `fontWeight` literal (`"500"`, `"600"`, `"700"`) en lugar de usar `font(...)` / `FONT.*`, rompiendo la regla explícita de `src/constants/theme.ts:418-424` (en Android sumar `fontWeight` provoca negrita sintética o caída a fuente del sistema, y `"700"` ni siquiera existe en `FONT_FAMILY`). Además, 3 archivos hardcodean `fontFamily: "monospace"` (inexistente en iOS).
3. **Bug UX en `DeleteSessionModal.tsx`:** Si `onUnlockPin(pin)` retorna `false` (PIN incorrecto), el modal no muestra mensaje de error en el campo `Input` ni feedback visual.
4. **Fragmentación modal:** `LoadingOverlay.tsx` usa `<Modal animationType="fade">` propio fuera de `ModalShell` (sin `statusBarTranslucent` ni `BlockingModals`), y 5 archivos definen `<ModalShell>` inline en vez de reutilizar `ConfirmActionModal` o modales dedicados.
5. **Brecha de accesibilidad en organismos de configuración/auditoría:** `AdminZonePanel.tsx` (775 L), `BackupSection.tsx` (262 L) y `SessionAuditView.tsx` (319 L) no declaran atributos `accessibilityRole` / `accessibilityLabel` propios en sus contenedores o acciones compuestas.

### Menor
1. **Duplicación de patrón `iconWrap` (`32x32` / `34x34` + `TOKENS.radius.sm + 2`):** Repetido en 6 archivos (`trace.tsx:172`, `sites/index.tsx:128`, `HealthRow.tsx:56`, `OrphanReviewCard.tsx:99`, `SettingsRow.tsx:163`, `StepperRow.tsx:116`).
2. **Componentes redundantes o infrautilizados:** `Row.tsx` (1 consumidor), `KeyValueRow.tsx` (2 consumidores, solapa con `DetailRow`), `LoadingOverlay.tsx` (1 consumidor), `CardHeader` en `Card.tsx` (0 consumidores).
3. **Código muerto:** `src/constants/flags.ts` (0 consumidores), `src/constants/uiLiterals.ts` (solo tests), y 69 símbolos exportados sin uso en producción (detallados en §7A).
4. **Inconsistencias menores de navegación y SafeArea:** `support/guide/[id]` sin `headerRight`; `legal`, `sites`, `support` con `HelpButton` mientras `report`, `session`, `system` usan `HeaderActions`; doble `SafeAreaView` potencial en `(onboarding)/_layout.tsx` + `ScreenScroll`.

---

## 7. Debug Paralelo (A – E)

### A. Código y Símbolos No Utilizados

**Archivos sin consumidores de producción (2):**
- `src/constants/flags.ts` (13 L, 0 tests, 0 consumidores)
- `src/constants/uiLiterals.ts` (87 L, solo usado por su test)

**Símbolos exportados sin uso en producción (selección de los 69 detectados):**
- **Components / UI (`src/components/`):** `CardHeader` (`Card.tsx`), `BLUR_SUPPORTED` (`GlassSurface.tsx`), `NARROW_WIDTH` (`OperationalHeroCard.tsx`), `SCREEN_PADDING` (`ScreenContainer.tsx`), `BACKUP_PASSPHRASE_MIN_UI` (`BackupSection.tsx`), `SCREEN_OWNED_DIALOGS` y `BLOCKING_DIALOGS` (`FeedbackBridge.tsx`), `KeyboardScrollContext` y `scrollFieldIntoView` (`keyboard.tsx`), `toneColors` (`StatusPill.tsx`), `timelineEventTitle` y `filterHumanMilestones` (`SessionTimeline.tsx`).
- **Constants / Theme / Support:** `EASINGS` (`src/constants/animations.ts`), `currentVersionLine` (`src/support/versionLine.ts`), `EMPTY_PRACTICE` y `loadPractice` (`src/support/practice.ts`), `PALETTE_DARK`, `PALETTE_CONTRAST`, `PALETTE_CONTRAST_LIGHT`, `withAlpha`, `FONT_FAMILY` (`src/constants/theme.ts` — usados internamente, exportados sin consumidores externos).
- **Utils (`src/utils/`):** `readTwoPositions` (`locateReadings.ts`), `permissionCardEnabled` (`permissionChain.ts`, remanente de `PermissionCard` retirado), `parseDraftNumber` (`adminDraftValidation.ts`), `DEFAULT_CALENDAR`, `shiftPeriod`, `parsePeriodId`, `biweeklyContaining`, `pacificOffsetMinutes`, `corporateOffsetMinutes` (`dateUtils.ts`), `quincenaContaining`, `monthContaining` (`reportRange.ts`), `backgroundGuidance` (`permissionGuidance.ts`).

### B. Componentes Duplicados

| Canónico | Duplicado / Variante | Plan de consolidación | Riesgo |
| --- | --- | --- | --- |
| `SettingsRow` (`DetailRow`) | `KeyValueRow.tsx` (`blocks/`) y `Row.tsx` (`ui/`) | Añadir prop `mono` o variante compacta en `DetailRow`; migrar los 2 consumidores de `KeyValueRow` y el único de `Row` (`health.tsx`). | **Bajo** |
| `LoadingState` + `ModalShell` | `LoadingOverlay.tsx` (`ui/`) | Reemplazar el único uso en `reports.tsx` por `LoadingState` inline o `ModalShell` no descartable, y eliminar `LoadingOverlay.tsx`. | **Bajo** |
| `ConfirmActionModal` | 4 `<ModalShell>` inline (`disclosure.tsx`, `index.tsx`, `conflict.tsx`, `PermissionsStep.tsx`) | Reemplazar confirmaciones inline por `ConfirmActionModal` (o extraer `SplitSessionModal` en `conflict.tsx`). | **Medio** |
| `EmptyState` | `NotFoundState.tsx` (`ui/`) | Mantener `NotFoundState` solo como preset semántico fino (7 consumidores), sin lógica propia. | **Nulo** |
| `SummaryCard` | `DailySummaryBlock.tsx` (`ui/`) | Mantener `DailySummaryBlock` solo si conserva la barra de progreso diaria; tokenizar `height: 6`. | **Bajo** |
| *(Nueva primitiva `IconBox`)* | `iconWrap` duplicado 6 veces (`trace.tsx`, `sites/index.tsx`, `HealthRow`, `OrphanReviewCard`, `SettingsRow`, `StepperRow`) | Crear `<IconBox>` en `src/components/ui/` con `TOKENS.layout.iconBox` (`34`) y `TOKENS.radius.button` (`10`). | **Bajo** |

### C. Violaciones del Design System (Listado Exacto)

*(Nota: `audit:theme` ya garantiza 0 literales hex/`PALETTE`/`white`/`black` en UI. Este listado cubre las dimensiones que `audit:theme` no inspecciona.)*

1. **`fontFamily` hardcodeado (3):**
   - `app/report/pack/[packId].tsx:230` (`fontFamily: "monospace"`)
   - `src/components/blocks/KeyValueRow.tsx:23` (`fontFamily: "monospace"`)
   - `src/components/ui/SettingsRow.tsx:181` (`fontFamily: "monospace"`)
2. **`fontWeight` literal fuera de `font()` (7):**
   - `src/components/blocks/AdminZonePanel.tsx:762` (`fontWeight: "600"`)
   - `src/components/blocks/HealthRow.tsx:59` (`fontWeight: "500"`)
   - `src/components/blocks/PermissionGuidancePanel.tsx:71` (`fontWeight: "700"` — peso inexistente en Inter)
   - `src/components/support/ThemeSwitch.tsx:133` (`fontWeight: "600"`)
   - `src/components/ui/SessionTimeline.tsx:300` (`fontWeight: "600"`)
   - `src/components/ui/SettingsRow.tsx:173` (`fontWeight: "500"`)
   - `src/components/ui/StepperRow.tsx:123` (`fontWeight: "500"`)
3. **`borderWidth` literal (3):**
   - `src/components/support/ThemeSwitch.tsx:101` (`borderWidth: 1.5`)
   - `src/components/ui/Card.tsx:89` (`borderWidth: 1.5`)
   - `src/components/ui/LoadingOverlay.tsx:164` (`borderWidth: 3`)
4. **`letterSpacing` literal (6):**
   - `src/components/support/Walkthrough.tsx:75` (`1`), `AppBrandTitle.tsx:175` (`2`), `Input.tsx:218` (`1`), `IntegrityBadge.tsx:71` (`0.5`), `PracticeWatermark.tsx:26` (`6`), `Section.tsx:37` (`1.5`).
5. **Tamaños `width` / `height` / `minHeight` / `maxWidth` / `iconSize` literales:**
   - `ModalShell.tsx:112`: `iconSize: 28` (debe ser `ICON.xxl`).
   - `iconWrap` (`32x32` / `34x34`): `trace.tsx:172`, `sites/index.tsx:128`, `HealthRow.tsx:56`, `OrphanReviewCard.tsx:99`, `SettingsRow.tsx:163-164`, `StepperRow.tsx:116-117`.
   - Otros tamaños fijos: `settings.tsx:702-703` (`54x54`), `AdminZonePanel.tsx:745-746` (`40x40`), `PermissionGuidancePanel.tsx:64-65` (`20x20`), `Card.tsx:86-87` (`36x36`), `StepperRow.tsx:127-128` (`36x36`), `LoadingOverlay.tsx:161-162,167-168` (`36x36`, `56x56`), `ThemeSwitch.tsx:106,121` (`height: 52`, `6`), `DailySummaryBlock.tsx:58` (`height: 6`), `OperationalHeroCard.tsx:282` (`height: 6`), `DocumentPreviewWidget.tsx:176` (`height: 1`), `EmptyState.tsx:95` (`maxWidth: 320`), `StatusPill.tsx:79` (`minHeight: 22`).

### D. Cumplimiento de Estados Obligatorios (`AGENT.md` §3)

| Grupo de pantallas | Loading | Empty | Error | Estado de cumplimiento |
| --- | --- | --- | --- | --- |
| `app/report/[periodId].tsx`, `app/session/[id]/audit.tsx` | Sí | Sí | Sí | **Cumple 100%** |
| `app/(tabs)/history.tsx` | Sí (`!selectIsHydrated`) | Sí | **No** | **Incumple** (falta error) |
| `app/(tabs)/reports.tsx` | Sí | Sí | **No** (`preview.error` ignorado) | **Incumple** (falta error) |
| `app/(tabs)/index.tsx` | **No** | Sí | **No** (`useQuery.error` ignorado) | **Incumple** (faltan loading y error) |
| `app/(tabs)/settings.tsx` | **No** | N/A | **No** | **Incumple** (faltan loading de hidratación y error) |
| `app/report/pack/[packId].tsx`, `app/session/[id].tsx`, `app/session/[id]/trace.tsx` | Sí | Sí | **No** (`useQuery.error` ignorado) | **Incumple** (falta error) |
| `app/system/health.tsx` | **No** | **No** | **No** (`useQuery.error` ignorado) | **Incumple** (faltan los 3) |
| `app/sites/index.tsx`, `app/sites/[id].tsx`, `app/system/conflict.tsx` | Parcial | Sí | **No** | **Parcial** (falta error) |

### E. Arquitectura de Capas (`Views → Components → Services → Persistence`)

- **Dependencias circulares:** **0 ciclos** detectados en todo `app/` y `src/`.
- **Violaciones directas (10 imports indebidos en `src/components/`):**
  1. `Component → Persistence`: `src/components/feedback/ErrorBoundary.tsx` → `src/services/persistence/LoggingService.ts`
  2. `Component → Runtime`: `src/components/feedback/FeedbackBridge.tsx` → `src/services/runtime/monitoring/criticalNotices.ts`
  3. `Component → Domain`: `src/components/blocks/SessionListItem.tsx` → `src/services/domain/payrollDisplay.ts`
  4. `Component → Domain`: `src/components/blocks/OrphanReviewCard.tsx` → `src/services/domain/sessionTimeGuard.ts`
  5. `Component → Evidence`: `src/components/blocks/OrphanReviewCard.tsx` → `src/services/evidence/TimeAuthorityService.ts`
  6. `Component → Domain`: `src/components/modals/EditSessionModal.tsx` → `src/services/domain/PayrollEngineService.ts`
  7. `Component → Domain`: `src/components/modals/EditSessionModal.tsx` → `src/services/domain/sessionTimeGuard.ts`
  8. `Component → Evidence`: `src/components/modals/EditSessionModal.tsx` → `src/services/evidence/TimeAuthorityService.ts`
  9. `Component → Domain`: `src/components/modals/LunchModal.tsx` → `src/services/domain/sessionTimeGuard.ts`
  10. `Component → Evidence`: `src/components/modals/LunchModal.tsx` → `src/services/evidence/TimeAuthorityService.ts`

---

## 8. Deuda Técnica Priorizada

| Prioridad | Ítem | Archivos afectados | Impacto |
| --- | --- | --- | --- |
| **P0** | Agregar estado `"error"` a `ScreenStatus` / `ScreenStatusBanner` y manejar `.error` en las 7 pantallas `useQuery` + `history.tsx` y `settings.tsx` | `screen.ts`, `ScreenStatusBanner.tsx`, `index.tsx`, `history.tsx`, `reports.tsx`, `settings.tsx`, `pack/[packId].tsx`, `session/[id].tsx`, `trace.tsx`, `health.tsx` | Cumplimiento de `AGENT.md` §3 y resiliencia ante fallos de SQLite. |
| **P0** | Mostrar error de PIN incorrecto en `DeleteSessionModal` | `src/components/modals/DeleteSessionModal.tsx` | Evita bloqueo silencioso en flujo destructivo crítico. |
| **P1** | Desacoplar las 10 violaciones de capa (`ErrorBoundary`, `EditSessionModal`, `LunchModal`, `OrphanReviewCard`, `SessionListItem`, `FeedbackBridge`) | `src/components/` + `src/core/selectors/` | Restaura la frontera pura `UI → Core → Services → Persistence`. |
| **P1** | Corregir `fontWeight` literales (especialmente `"700"`) y crear token `FONT.mono` | `theme.ts` + 10 archivos UI | Elimina fuentes sintéticas en Android y fallback inconsistente en iOS. |
| **P1** | Dividir `AdminZonePanel.tsx` (775 L), `settings.tsx` (720 L) e `index.tsx` (701 L) | `src/components/blocks/`, `app/(tabs)/` | Reduce complejidad cognitiva y habilita pruebas unitarias acotadas. |
| **P2** | Consolidar duplicados (`LoadingOverlay`, `Row`, `KeyValueRow`, `iconWrap` → `IconBox`, `<ModalShell>` inline → `ConfirmActionModal`) | `src/components/ui/`, `src/components/blocks/`, `src/components/modals/` | Reduce superficie de mantenimiento y unifica animaciones modales. |
| **P2** | Añadir `accessibilityRole` / `accessibilityLabel` en `AdminZonePanel`, `BackupSection` y `SessionAuditView` | `src/components/blocks/` | Mejora cobertura de lectores de pantalla en flujos administrativos. |
| **P3** | Limpiar código muerto (`flags.ts`, `uiLiterals.ts` a `scripts/`, `CardHeader`, `EASINGS`, `permissionCardEnabled`, helpers de fecha sin uso) y ampliar `audit-theme.ts` | `src/constants/`, `src/utils/`, `scripts/audit-theme.ts` | Mantiene el árbol limpio y automatiza la detección de `fontWeight`/tamaños literales. |

---

## 9. Quick Wins (Bajo Riesgo, Alto Impacto)

1. **Reemplazar `fontWeight: "500"|"600"|"700"` por `...font(...)` / `...FONT.*`** en los 7 archivos detectados y `iconSize: 28` por `ICON.xxl` en `ModalShell.tsx:112`.
2. **Agregar `FONT.mono`** en `src/constants/theme.ts` (`Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" })`) y sustituir los 3 literales `"monospace"`.
3. **Mostrar mensaje de error en `DeleteSessionModal.tsx`** cuando `onUnlockPin` retorne `false`.
4. **Eliminar `src/constants/flags.ts` y `CardHeader`** (`Card.tsx`), y mover `uiLiterals.ts` a `scripts/` o `test/`.
5. **Ampliar `scripts/audit-theme.ts`** para alertar sobre `fontWeight:`, `fontFamily:` y `rgba(` literales en UI.

---

## 10. Plan de Refactorización (3 Fases)

### Fase 1 — Estabilidad de Estados, Accesibilidad Modal, Quick Wins DS y Activos Base de Marca
- *(Aplicado en PR #129, `5d9a728`)* Extender `ScreenStatus` con `"error"`, actualizar `ScreenStatusBanner` con reintento, conectar `useQuery.error` / `selectBootError` en pantallas, guardia `selectIsHydrated` en `settings.tsx`, feedback de PIN inválido en `DeleteSessionModal.tsx`, `FONT.mono`, `ICON.xxl` en `ModalShell.tsx` y corrección de `fontWeight: "700"` en `PermissionGuidancePanel.tsx`.
- *(Pendiente V1.x)* Sustituir los 6 `fontWeight` y 2 `"monospace"` literales restantes por `font()` / `FONT.mono`, retirar código muerto (`flags.ts`, `CardHeader`) y ampliar `scripts/audit-theme.ts` para detectar `fontWeight:` y `fontFamily:`.
- *(Pendiente V1.x — Marca e Íconos)* Ubicar los SVG/PNG fuente de `dual-tracker-assets.zip` en `assets/brand/` y generar los PNG nativos en `assets/images/` (`1024×1024` para `icon`/`splash`/`adaptive`/`adaptive-monochrome`, `48×48` para `favicon.png`, `96×96` blanco+alfa para `notification-icon.png`), extraer trazos a `src/components/brand/paths.ts`, crear `<BrandMark variant="primary" | "success" | "info" | "danger" | "warning" | "neutral" />` conectado a `useTheme().colors` (sin hex literales) y actualizar `buildConfig.test.ts` + `marks.test.tsx`.

### Fase 2 — Desacoplamiento de Capas y Consolidación de Componentes
- Mover cálculos de nómina/tiempo de `EditSessionModal`, `LunchModal`, `OrphanReviewCard` y `SessionListItem` a `src/core/selectors/` o hooks de `src/core/hooks/`, pasando resultados y callbacks por props.
- Inyectar logger/callbacks en `ErrorBoundary` y `FeedbackBridge` desde `app/_layout.tsx` para eliminar imports directos a `Persistence` y `Runtime`.
- Introducir `<IconBox>` en `src/components/ui/` reemplazando los 6 `iconWrap` repetidos y conectar las 5 variantes semánticas de `<BrandMark>` en primitivas compartidas (`StatusPill`, `IntegrityBadge`, `AlertCenter`, `ScreenStatusBanner`, `EmptyState`).
- Actualizar `AppBrandTitle.tsx` con los logos completos (`logo-no-background.png` o `logo-dark` / `logo-light` según tema).
- Migrar `Row` y `KeyValueRow` a `DetailRow` (`SettingsRow`), retirar `LoadingOverlay.tsx` migrando `reports.tsx`, y reemplazar los `<ModalShell>` inline de confirmación por `ConfirmActionModal`.

### Fase 3 — Descomposición de Organismos y Pantallas Monolíticas
- Dividir `AdminZonePanel.tsx` (775 L) en `CompanyPolicySection`, `PayrollRatesSection`, `LegalFlagsSection` y `AdminSecuritySection`, añadiendo atributos de accesibilidad completos.
- Extraer `WorkerSettingsSection` desde `app/(tabs)/settings.tsx` (720 L) y separar `ActiveShiftView` / `IdleShiftView` desde `app/(tabs)/index.tsx` (701 L).
- Dividir `LunchModal.tsx` (234 L) en `LunchCloseModal` y `LunchSupervisorModal`, y extraer `SplitSessionModal` desde `app/system/conflict.tsx`.
- Estandarizar `headerRight` en `app/support/_layout.tsx`, eliminar la doble envoltura `SafeAreaView` en `(onboarding)/_layout.tsx` y validar `accessibilityLabel` / `decorative` y contraste claro/oscuro en los nuevos logos y `<BrandMark>`.

---

## 11. Anexos y Evidencia

### Metodología de verificación
- **Base verificada:** `git checkout d296f88ea0b5a87ef274ef1d3d7110ba76a06fe8` (sin modificaciones de código fuente de la app).
- **Cobertura escaneada:** 38 archivos en `app/` (excluyendo tests), 87 archivos en `src/components/` (excluyendo tests), `src/constants/`, `src/core/hooks/`, `src/utils/`, `src/support/`.
- **Métricas agregadas extraídas del código:**
  - `0` dependencias circulares en `app/` y `src/`.
  - `10` violaciones de capa (`Component → Persistence/Domain/Evidence/Runtime`).
  - `2` archivos sin consumidores en producción (`src/constants/flags.ts`, `src/constants/uiLiterals.ts`).
  - `69` símbolos exportados sin consumidores en producción (a través de análisis de barrels `index.ts`).
  - `7` de `9` pantallas con `useQuery(...)` sin lectura de `.error`.
  - `7` literales `fontWeight` y `3` literales `fontFamily: "monospace"` en UI (`scripts/audit-theme.ts` no los detecta actualmente).

### Histórico de auditorías

| Fecha | Commit auditado | Auditor | Estado | Resumen / Cambios respecto a la anterior |
| --- | --- | --- | --- | --- |
| 2026-12-07 | `d296f88ea0b5a87ef274ef1d3d7110ba76a06fe8` | Gemini | VIGENTE | Auditoría inicial de arquitectura UI/UX y debug paralelo (Screens, Modals, Primitives, Molecules, Organisms, capas, estados obligatorios y Design System). |
| 2026-12-08 | `d18819f4eebbe363078258c9c93d81e57396c8a5` | Gemini | VIGENTE | Actualización de §10: registra cierre de Fase 1 crítica (PR #129) e incorpora el plan de integración de marca e íconos semánticos (`dual-tracker-assets.zip`) en Fases 1–3 para V1.x. |
