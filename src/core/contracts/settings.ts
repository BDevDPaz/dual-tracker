/**
 * Settings separados en tres esquemas (Propuesta Técnica §4.6):
 * perfil de persona, política de empresa y preferencias de dispositivo.
 */
import type { TraceMode } from "./spatial";
import type { PermissionKey } from "./permissions";

/** Perfil laboral — siempre editable (Propuesta de Producto §5.14). */
export interface PersonProfile {
  employeeName: string;
  /** Tarifa horaria del operario (Propuesta de Producto §5.6: se captura en el alta). */
  hourlyRate: number;
  language: "es" | "en";
  /** Preferencia de idioma ("system" sigue al teléfono). Ausente en datos antiguos = idioma guardado. */
  languagePreference?: "system" | "es" | "en";
  /** HH:mm del recordatorio diario. */
  dailyReminderTime: string;
  /**
   * Tema visual (ThemeContext). El perfil nuevo usa "system" (el teléfono).
   * Ausente en una fila ya guardada = "dark" (ThemeContext).
   */
  theme?: "system" | "dark" | "light";
  /**
   * Alto contraste (Ajustes). Ausente = apagado. No cambia la nómina ni el tema
   * system | dark | light: solo la paleta que pinta ThemeContext.
   */
  highContrast?: boolean;
  /**
   * Tema del PDF del comprobante. Ausente = claro. No es el tema de la app
   * (`theme`): solo lo leen los sellos nuevos al pintar el documento.
   */
  comprobanteTheme?: "light" | "dark";
  /** Nombre del contacto de emergencia (cifrado en SQLite app_kv). */
  emergencyContactName?: string;
  /** Teléfono del contacto de emergencia (cifrado en SQLite app_kv). */
  emergencyContactPhone?: string;
  /** Días laborales para el recordatorio diario (0 = domingo .. 6 = sábado). Ausente = [1,2,3,4,5]. */
  workDays?: number[];
  /** Horario de silencio para avisos no críticos / sonido. Ausente = false. */
  quietHoursEnabled?: boolean;
  /** Inicio del horario de silencio (HH:mm). Ausente = "22:00". */
  quietHoursStart?: string;
  /** Fin del horario de silencio (HH:mm). Ausente = "07:00". */
  quietHoursEnd?: string;
  /** Sonido en notificaciones. Ausente = true. */
  soundEnabled?: boolean;
  /** Vibración y hápticos en la app y notificaciones. Ausente = true. */
  vibrationEnabled?: boolean;
}

/**
 * Calendario laboral (spec v1.3 §5.1) [CONFIRMAR CON ASESORÍA LEGAL].
 * Entrada del historial: vigente desde effectiveFromMs (zona corporativa).
 */
export interface CalendarEntry {
  effectiveFromMs: number;
  /** Inicio de jornada en minutos desde las 00:00 de pared, 0..1439. */
  workdayStartMinutes: number;
  /** Día de inicio de semana laboral: 0 = domingo, 1 = lunes … 6 = sábado. */
  workweekStartDay: number;
}

/**
 * Criterios laborales que la spec marca [CONFIRMAR CON ASESORÍA LEGAL].
 * Se implementan detrás de estas banderas con valores por defecto conservadores.
 */
export interface PayrollLegalFlags {
  /**
   * Umbral semanal de un periodo de transición más corto que 7 días (§5.1).
   * FULL (por defecto de la spec) = 40 h completas; PRORATED = proporcional a su duración.
   */
  transitionWeeklyThreshold: "FULL" | "PRORATED";
  /** §5.6 P6: doble tiempo > 12 h por día/jornada (CA). Por defecto false (apagado hasta confirmar con asesoría legal); un valor guardado por la empresa se respeta. */
  caDoubleTime: boolean;
  /** §5.6 P6: séptimo día consecutivo de la semana laboral (CA). Por defecto false (apagado hasta confirmar con asesoría legal); un valor guardado por la empresa se respeta. */
  caSeventhDay: boolean;
}

/** Política de empresa — detrás de SecurityService (zona administrativa). */
export interface CompanyPolicy {
  employerName: string;
  companyEmail: string;
  overtimeMultiplier: number;
  /** Id de PayrollPolicy vigente (versionada). */
  overtimePolicyId: string;
  /** Radio por defecto de los sitios. */
  defaultRadiusM: number;
  /** Límite de destinos activos (Propuesta §5.5: destinationLimit). */
  destinationLimit: number;
  /** Retención de miga de pan en días (Propuesta §5.4: "por ejemplo 90 días"). */
  traceRetentionDays: number;
  /** Modo de rastro permitido por la empresa. */
  traceMode: TraceMode;
  /** Debounce de salida configurable (§4.3). */
  exitDebounceMs: number;
  /** Plazo de decisión tras la primera salida (EXIT_DECISION_TIMER). */
  exitDecisionWindowMs: number;
  /**
   * Portal del empleador (tanda 2). Ausente = desactivado y sin URL.
   * No se envía nada si no hay una URL https explícita y la bandera en true.
   */
  employerPortalEnabled?: boolean;
  /** URL https del portal. Vacía o null = no configurado. */
  employerPortalUrl?: string | null;
  /** Qué pasa si el plazo expira (§7.2: "CONFLICT o AUTO según política"). */
  exitDecisionExpiry: "CONFLICT" | "AUTO_IF_CONFIRMED_OUTSIDE";
  // TransitPolicy (§5.6)
  transitPaid: boolean;
  transitRateMultiplier: number;
  transitCountsTowardOvertime: boolean;
  /**
   * Historial de calendario laboral ordenado (spec v1.3 §5.1). Ausente =
   * [{ 0, 00:00, lunes }]. Solo se modifica con el caso de uso de cambio de
   * calendario (prospectivo, con asiento CALENDAR_CHANGED).
   */
  calendarHistory?: CalendarEntry[];
  /** Banderas de criterios pendientes de asesoría legal (ausente = valores por defecto). */
  payrollLegalFlags?: Partial<PayrollLegalFlags>;
  /**
   * Zona IANA del reloj de pared de la nómina. Ausente = America/Los_Angeles.
   * No cambia las reglas de horas extra: siguen siendo las de California.
   * Cada jornada guarda la zona con la que se registró.
   */
  timezone?: string;
  /**
   * Espera antes del fichaje automático, en milisegundos. 0 o ausente = la
   * llegada fiable entra al momento. Un sitio puede poner otro valor.
   * No cambia la fórmula de la nómina.
   */
  arrivalDwellMs?: number;
  /** Precisión máxima (m) para fichar solo. Por encima, dentro del radio, solo se pregunta. */
  arrivalAccuracyM?: number;
  /** Lecturas buenas seguidas antes del fichaje automático. */
  arrivalReadings?: number;
  /**
   * Objetivo diario en minutos para la barra de progreso (P6).
   * Ausente = 480 (8 h). LiveShiftPanel / Hero usan este valor y lo limitan a 0-1.
   * No cambia la nómina: solo el progreso visual del día.
   */
  dailyTargetMinutes?: number;
  /**
   * DT-06: si está activo, ARRIVAL_CONFIRMED en ESPERANDO registra
   * `bookkeeping.arrivedAtMs` y espera `CONFIRM_WORK_START` para iniciar el
   * tiempo trabajado. Por defecto false (arranque directo actual).
   */
  requireStartConfirmationOnArrival?: boolean;
  /** DT-06: hora programada opcional ("HH:mm") para recordar el inicio tras llegada temprana. */
  scheduledShiftStartHHmm?: string | null;
}

/**
 * Paso del alta en el que se reanuda (H-1). Marcador guardado, no deducido de
 * los datos: lo escribe SAVE_ONBOARDING_PROGRESS al completar cada paso y lo
 * limpian COMPLETE_ONBOARDING, WITHDRAW_CONSENT y REPEAT_ONBOARDING.
 */
export type OnboardingStep = "permissions" | "profile" | "ready";

/** Preferencias de dispositivo (no sensibles). */
export interface DevicePreferences {
  onboardingCompleted: boolean;
  /** Versión del descargo aceptada (DualDisclosureService). */
  disclosureAcceptedVersion: string | null;
  disclosureAcceptedAtMs: number | null;
  /** H-1: paso del alta en curso; null sin alta empezada o con el alta completa. Ausente en datos antiguos = null. */
  onboardingStep?: OnboardingStep | null;
  /** DT-01: intentos de diálogo de permiso mostrados en el dispositivo. */
  permissionPromptCounts?: Partial<Record<PermissionKey, number>>;
  /** DT-03: desbloqueo biométrico opcional para zona administrativa (PIN sigue como respaldo). */
  biometricAdminEnabled?: boolean;
  /** DT-09: máximo de archivos .dtbackup retenidos en caché tras exportar (default 5). */
  backupRetentionCount?: number;
}

export interface SettingsSnapshot {
  profile: PersonProfile;
  company: CompanyPolicy;
  device: DevicePreferences;
}

export interface SettingsPatch {
  profile?: Partial<PersonProfile>;
  /** Requiere zona admin desbloqueada. */
  company?: Partial<CompanyPolicy>;
  /** DT-03: requiere zona admin desbloqueada. */
  device?: { biometricAdminEnabled?: boolean };
  /**
   * Cambio de calendario laboral (spec v1.3 §5.1). Requiere zona admin; entra
   * en vigor al final de la semana laboral en curso.
   */
  calendar?: Pick<CalendarEntry, "workdayStartMinutes" | "workweekStartDay">;
}
