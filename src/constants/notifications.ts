/**
 * Identificadores de acciones y categorías de notificación.
 * Base: el código heredado (src/constants/notifications.ts), ampliado con la tercera
 * acción de la Propuesta Técnica §4.4: cerrar / seguir / trasladar.
 */
export const NOTIFICATION_ACTIONS = {
  /** "Sigo trabajando" → intención STAY_WORKING. */
  STAY_WORKING: "ACTION_STAY_WORKING",
  /** "Cerrar jornada" → intención CLOSE_DAY (hora = primera salida). */
  END_SESSION: "ACTION_END_SESSION",
  /** "Trasladar" → abre Hoy con DailySetupModal en modo transit (requiere destino). */
  TRANSFER: "ACTION_TRANSFER",
  /** Recordatorio diario → abre Hoy y dispara DailySetupModal si NO_INICIADA. */
  DAILY_SETUP: "ACTION_DAILY_SETUP",
  /** «Lo tomé»: reconoce el descanso sin descontar tiempo. */
  REST_TAKEN: "ACTION_REST_TAKEN",
  /** N10: Todo bien. Solo asiento, no cambia la jornada. */
  ACK_DAY: "ACTION_ACK_DAY",
  /** N10: Corregir. Abre la jornada para un ajuste con nota. */
  CORRECT_DAY: "ACTION_CORRECT_DAY",
  /** N15: sigue trabajando, sin abrir la app. */
  ORPHAN_CONTINUE: "ACTION_ORPHAN_CONTINUE",
  /** N15: abre la app para confirmar la hora de fin. */
  ORPHAN_END: "ACTION_ORPHAN_END",
  /** N16: abre la confirmación de 2×. No extiende sola. */
  EXTEND_SHIFT: "ACTION_EXTEND_SHIFT",
  /** N12: reanudar el almuerzo. */
  RESUME: "ACTION_RESUME",
  /** N01: empieza la jornada del sitio propuesto. */
  START_DAY: "ACTION_START_DAY",
  /** N01: silencia solo el día en curso. */
  SILENCE_DAY: "ACTION_SILENCE_DAY",
  /** N07: otro trabajo. Abre el selector de traslado. */
  OTHER_WORK: "ACTION_OTHER_WORK",
  /** N07: mandado. TRANSFER_START con propósito ERRAND. */
  ERRAND: "ACTION_ERRAND",
  /** N13. */
  TRANSIT_BACK: "ACTION_TRANSIT_BACK",
  TRANSIT_ARRIVED: "ACTION_TRANSIT_ARRIVED",
  /** N14 y N19: abre Salud. */
  REPAIR: "ACTION_REPAIR",
  /** N06: la persona confirma que trabaja en ese punto. */
  OFFSITE_YES: "ACTION_OFFSITE_YES",
  /** Tras cancelar un traslado lejos del origen. */
  RETURN_TO_SITE: "ACTION_RETURN_TO_SITE",
  FINISH_SHIFT: "ACTION_FINISH_SHIFT",
  /** DT-06: confirma el inicio efectivo tras llegada temprana. */
  CONFIRM_WORK_START: "ACTION_CONFIRM_WORK_START",
  /** REM-04: confirma traslado sugerido al detectar entrada en otro sitio. */
  TRANSFER_SUGGEST_CONFIRM: "ACTION_TRANSFER_SUGGEST_CONFIRM",
  /** REM-04: ignora la sugerencia de traslado. */
  TRANSFER_SUGGEST_DISMISS: "ACTION_TRANSFER_SUGGEST_DISMISS",
  /** N03: empezar ya. */
  ARRIVAL_NOW: "ACTION_ARRIVAL_NOW",
  /** N03: no es trabajo. No crea entrada. */
  ARRIVAL_DISMISS: "ACTION_ARRIVAL_DISMISS",
  /** N08: 30 min de almuerzo. */
  LUNCH_30: "ACTION_LUNCH_30",
  /** N08: cerrar sin descontar. */
  LUNCH_SKIP: "ACTION_LUNCH_SKIP",
} as const;

export const NOTIFICATION_CATEGORIES = {
  EXIT_DETECTION: "CATEGORY_EXIT_DETECTION",
  DAILY_REMINDER: "CATEGORY_DAILY_REMINDER",
  REST_BREAK: "CATEGORY_REST_BREAK",
  DAY_SUMMARY: "CATEGORY_DAY_SUMMARY",
  /** N10 cuando no hubo almuerzo: Corregir es el primer botón. */
  DAY_SUMMARY_CORRECT: "CATEGORY_DAY_SUMMARY_CORRECT",
  ORPHAN_REVIEW: "CATEGORY_ORPHAN_REVIEW",
  EXTEND_SHIFT: "CATEGORY_EXTEND_SHIFT",
  LUNCH_RESUME: "CATEGORY_LUNCH_RESUME",
  TRANSIT: "CATEGORY_TRANSIT",
  INTEGRITY: "CATEGORY_INTEGRITY",
  OFFSITE: "CATEGORY_OFFSITE",
  RETURN_OR_FINISH: "CATEGORY_RETURN_OR_FINISH",
  EARLY_ARRIVAL_START: "CATEGORY_EARLY_ARRIVAL_START",
  TRANSFER_SUGGESTION: "CATEGORY_TRANSFER_SUGGESTION",
  ARRIVAL_HOLD: "CATEGORY_ARRIVAL_HOLD",
  LUNCH_AT_CLOSE: "CATEGORY_LUNCH_AT_CLOSE",
  WEAK_GPS: "CATEGORY_WEAK_GPS",
} as const;

export const NOTIFICATION_CHANNELS = {
  DEFAULT: "default",
  /** Canal sin vibración para Android 8+ cuando vibrationEnabled === false. */
  DEFAULT_SILENT: "default-silent",
  /** Canal de baja importancia para la notificación persistente del FGS. */
  FOREGROUND_WORK: "foreground-work",
} as const;
