/**
 * NotificationService — Runtime (Propuesta Técnica §4.4)
 * Fusiona Notifications.ts, notificationsAdapter y NotificationActionHandler (código heredado).
 * ============================================================================
 *  - Un solo servicio para permisos, canal Android, recordatorio diario,
 *    avisos inmediatos y acciones (cerrar / seguir / trasladar).
 *  - Las acciones REENTRAN a SessionEngine como intenciones (origen
 *    NOTIFICATION) a través de un sink inyectado; nunca tocan SQLite.
 *  - Payload validado: título y cuerpo vacíos no se programan.
 *  - Corrige el código heredado: scheduleDailyReminder ya no cancela TODAS las
 *    notificaciones programadas (borraba también avisos de salida); cancela
 *    solo por identificador.
 */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { DevicePreferences, PermissionState, PersonProfile, SessionIntent, SessionPayrollPreview, SessionRecord, SpatialFact } from "../../../core/contracts";
import { NOTIFICATION_ACTIONS, NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from "../../../constants/notifications";
import { t } from "../../../i18n";
import { reminderTitleForHour } from "../../../i18n/labels";
import { activeCorporateTimezone, formatTime, fromWallClock } from "../../../utils/dateUtils";
import { planMealRestNotices } from "../../domain/caPremiums";
import { serializeError } from "../../../utils/serializeError";
import { TimeAuthorityService } from "../../evidence/TimeAuthorityService";
import { LoggingService } from "../../persistence/LoggingService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { KV_KEYS } from "../../persistence/schema";
import { SettingsService } from "../../persistence/SettingsService";
import { StoreActions } from "../../../core/store";
import { criticalKindsOf, recordCriticalNotice, type CriticalNoticeKind } from "./criticalNotices";
import { autoCloseContent, daySummaryContent, earlyArrivalStartContent, extendShiftContent, lunchResumeContent, LUNCH_RESUME_AFTER_MS, orphanNoticeContent } from "./dayNotices";
import { GeofenceRuntimeService } from "./GeofenceRuntimeService";

const DAILY_REMINDER_ID = "dualtracker-daily-reminder";
const exitNotificationId = (sessionId: number) => `dualtracker-exit-${sessionId}`;
const exitReminderId = (sessionId: number) => `dualtracker-exit-remind-${sessionId}`;
export const EXIT_REMINDER_AFTER_MS = 10 * 60_000;
const DEDUPE_THRESHOLD_MS = 3000;
const lastScheduled = new Map<string, number>();

/** H-1/H-5: ¿el alta está completa según las preferencias guardadas (KV DEVICE)? */
async function onboardingCompleteOnDisk(): Promise<boolean> {
  const device = await PersistenceService.getKv<DevicePreferences>(KV_KEYS.DEVICE).catch(() => null);
  return device?.onboardingCompleted === true;
}

interface SilenceMark {
  date: string;
}
interface ReregisterGuard {
  sessionId: number;
  siteId: number;
  atMs: number;
}

const WEEKDAY_MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function parseHhmmMinutes(hhmm: string | undefined, fallbackMin: number): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallbackMin;
}

export function isQuietAtWallMinutes(
  nowMinutes: number,
  profile?: Pick<PersonProfile, "quietHoursEnabled" | "quietHoursStart" | "quietHoursEnd"> | null,
): boolean {
  if (!profile?.quietHoursEnabled) return false;
  const start = parseHhmmMinutes(profile.quietHoursStart, 22 * 60);
  const end = parseHhmmMinutes(profile.quietHoursEnd, 7 * 60);
  if (start === end) return false;
  return start < end ? nowMinutes >= start && nowMinutes < end : nowMinutes >= start || nowMinutes < end;
}

function corporateClock(ms: number, timeZone: string = activeCorporateTimezone()): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = WEEKDAY_MAP[pick("weekday")] ?? new Date(ms).getDay();
  const hour = Number(pick("hour")) % 24;
  const minute = Number(pick("minute")) || 0;
  return { weekday, minutes: hour * 60 + minute };
}

export function isInQuietHours(
  nowMs: number,
  profile?: Pick<PersonProfile, "quietHoursEnabled" | "quietHoursStart" | "quietHoursEnd"> | null,
  timeZone?: string,
): boolean {
  if (!profile?.quietHoursEnabled) return false;
  return isQuietAtWallMinutes(corporateClock(nowMs, timeZone).minutes, profile);
}

export function nextWorkdayOffsetDays(
  todayWeekday: number,
  workDays: readonly number[],
  nowMinutes: number,
  targetMinutes: number,
  skipToday: boolean,
): number | null {
  if (!workDays.length) return null;
  const allowed = new Set(workDays);
  for (let offset = 0; offset < 7; offset++) {
    if (offset === 0 && (skipToday || nowMinutes >= targetMinutes)) continue;
    const wd = (todayWeekday + offset) % 7;
    if (allowed.has(wd)) return offset;
  }
  return allowed.has(todayWeekday) ? 7 : null;
}

async function shouldPlaySound(): Promise<boolean> {
  const settings = await SettingsService.load().catch(() => null);
  if (!settings) return true;
  if (settings.profile.soundEnabled === false) return false;
  return !isInQuietHours(TimeAuthorityService.now(), settings.profile, settings.company.timezone);
}

function corporateDateKey(ms: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: activeCorporateTimezone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function addDaysKey(key: string, days: number): { y: number; m: number; d: number } {
  const [y, m, d] = key.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + days);
  const next = new Date(utc);
  return { y: next.getUTCFullYear(), m: next.getUTCMonth() + 1, d: next.getUTCDate() };
}

/** Última jornada no cancelada. Si ese sitio ya no está activo, no se hereda otro. */
async function reminderTarget(): Promise<{ siteId: number | null; name: string | null }> {
  try {
    const sessions = await PersistenceService.listSessions();
    const usable = sessions.filter((s) => !s.bookkeeping.cancelled && !s.bookkeeping.isDeleted);
    usable.sort((a, b) => (b.actualStartAtMs ?? b.declaredStartAtMs) - (a.actualStartAtMs ?? a.declaredStartAtMs));
    const last = usable[0];
    if (!last?.siteId) return { siteId: null, name: null };
    const site = await PersistenceService.getSite(last.siteId);
    if (!site?.active) return { siteId: null, name: null };
    return { siteId: site.id, name: site.alias };
  } catch {
    return { siteId: null, name: null };
  }
}

function button(identifier: string, buttonTitle: string, opensAppToForeground = false) {
  return { identifier, buttonTitle, options: { opensAppToForeground } };
}

export type NotificationIntentSink = (intent: SessionIntent, sessionId: number | null) => Promise<void>;
export type NotificationUiSink = (req: {
  openExitModal?: boolean;
  openDailySetup?: "start" | "transit" | null;
  openExtendConfirm?: boolean;
  correctSessionId?: number | null;
  openOrphanReview?: boolean;
  openHealth?: boolean;
  openMoveSite?: boolean;
  exitReopened?: boolean;
  autoCloseBanner?: string | null;
  transferSuggestion?: {
    sessionId: number;
    toSiteId: number;
    toSiteAlias: string;
    detectedAtMs: number;
  } | null;
}) => void;

let intentSink: NotificationIntentSink | null = null;
let uiSink: NotificationUiSink | null = null;
let responseSub: Notifications.EventSubscription | null = null;

/** El listener vive en el módulo. Los tests lo sueltan para volver a cablearlo. */
export function __resetNotificationSinksForTests(): void {
  responseSub?.remove();
  responseSub = null;
  intentSink = null;
  uiSink = null;
}

function isSpam(key: string): boolean {
  const now = TimeAuthorityService.now();
  const last = lastScheduled.get(key);
  if (last && now - last < DEDUPE_THRESHOLD_MS) return true;
  lastScheduled.set(key, now);
  return false;
}

function toPermissionState(p: Notifications.NotificationPermissionsStatus): PermissionState {
  if (p.status === "granted") return "granted";
  if (p.status === "denied") return p.canAskAgain ? "denied" : "blocked";
  return "unknown";
}

/**
 * Samsung One UI no renombra un canal ya creado. Si el nombre guardado no es
 * el del idioma activo, se borra y se vuelve a crear. Si coincide, no se toca
 * (borrar siempre resetearía el ajuste del usuario en cada arranque).
 */
async function upsertChannel(
  id: string,
  cfg: { name: string; importance: Notifications.AndroidImportance; vibrationPattern?: number[]; enableVibrate?: boolean },
): Promise<void> {
  const existing = await Notifications.getNotificationChannelAsync(id).catch(() => null);
  if (existing && existing.name !== cfg.name) {
    await Notifications.deleteNotificationChannelAsync(id).catch(() => {});
  }
  await Notifications.setNotificationChannelAsync(id, cfg);
}

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  await upsertChannel(NOTIFICATION_CHANNELS.DEFAULT, {
    name: t("notifications.channelDefault"),
    importance: Notifications.AndroidImportance.MAX,
    enableVibrate: true,
    vibrationPattern: [0, 250, 250, 250],
  });
  await upsertChannel(NOTIFICATION_CHANNELS.DEFAULT_SILENT, {
    name: t("notifications.channelDefaultSilent"),
    importance: Notifications.AndroidImportance.MAX,
    enableVibrate: false,
  });
  await upsertChannel(NOTIFICATION_CHANNELS.FOREGROUND_WORK, {
    name: t("notifications.channelForeground"),
    importance: Notifications.AndroidImportance.LOW,
    enableVibrate: false,
  });
}

async function activeAndroidChannelId(): Promise<string | undefined> {
  if (Platform.OS !== "android") return undefined;
  const settings = await SettingsService.load().catch(() => null);
  return settings?.profile.vibrationEnabled === false
    ? NOTIFICATION_CHANNELS.DEFAULT_SILENT
    : NOTIFICATION_CHANNELS.DEFAULT;
}

async function ensureCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.REST_BREAK, [
    { identifier: NOTIFICATION_ACTIONS.REST_TAKEN, buttonTitle: t("notifications.restTaken"), options: { opensAppToForeground: false } },
  ]);
  const ack = { identifier: NOTIFICATION_ACTIONS.ACK_DAY, buttonTitle: t("notifications.actionAck"), options: { opensAppToForeground: false } };
  const correct = { identifier: NOTIFICATION_ACTIONS.CORRECT_DAY, buttonTitle: t("notifications.actionCorrect"), options: { opensAppToForeground: true } };
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.DAY_SUMMARY, [ack, correct]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.DAY_SUMMARY_CORRECT, [correct, ack]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.ORPHAN_REVIEW, [
    { identifier: NOTIFICATION_ACTIONS.ORPHAN_CONTINUE, buttonTitle: t("notifications.actionOrphanContinue"), options: { opensAppToForeground: false } },
    { identifier: NOTIFICATION_ACTIONS.ORPHAN_END, buttonTitle: t("notifications.actionOrphanEnd"), options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.EXTEND_SHIFT, [
    { identifier: NOTIFICATION_ACTIONS.EXTEND_SHIFT, buttonTitle: t("notifications.actionExtend"), options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.LUNCH_RESUME, [
    { identifier: NOTIFICATION_ACTIONS.RESUME, buttonTitle: t("notifications.actionResume"), options: { opensAppToForeground: false } },
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.EARLY_ARRIVAL_START, [
    { identifier: NOTIFICATION_ACTIONS.CONFIRM_WORK_START, buttonTitle: t("notifications.actionStartWorkNow"), options: { opensAppToForeground: false } },
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.TRANSFER_SUGGESTION, [
    button(NOTIFICATION_ACTIONS.TRANSFER_SUGGEST_CONFIRM, t("notifications.actionTransferConfirm")),
    button(NOTIFICATION_ACTIONS.TRANSFER_SUGGEST_DISMISS, t("notifications.actionTransferDismiss")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.EXIT_DETECTION, [
    button(NOTIFICATION_ACTIONS.END_SESSION, t("notifications.actionDoneToday")),
    button(NOTIFICATION_ACTIONS.OTHER_WORK, t("notifications.actionOtherWork")),
    button(NOTIFICATION_ACTIONS.ERRAND, t("notifications.actionErrand")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.ARRIVAL_HOLD, [
    button(NOTIFICATION_ACTIONS.ARRIVAL_NOW, t("notifications.actionStartNow")),
    button(NOTIFICATION_ACTIONS.ARRIVAL_DISMISS, t("notifications.actionNotWork")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.LUNCH_AT_CLOSE, [
    button(NOTIFICATION_ACTIONS.LUNCH_30, t("notifications.actionLunch30")),
    button(NOTIFICATION_ACTIONS.LUNCH_SKIP, t("notifications.actionNoLunch")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.WEAK_GPS, [
    button(NOTIFICATION_ACTIONS.ARRIVAL_NOW, t("notifications.actionStartNow")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.DAILY_REMINDER, [
    button(NOTIFICATION_ACTIONS.START_DAY, t("notifications.actionStartDay")),
    button(NOTIFICATION_ACTIONS.SILENCE_DAY, t("notifications.actionSilenceDay")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.TRANSIT, [
    button(NOTIFICATION_ACTIONS.TRANSIT_BACK, t("notifications.actionBack")),
    button(NOTIFICATION_ACTIONS.TRANSIT_ARRIVED, t("notifications.actionArrived")),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.INTEGRITY, [
    button(NOTIFICATION_ACTIONS.REPAIR, t("notifications.actionRepair"), true),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.OFFSITE, [
    button(NOTIFICATION_ACTIONS.OFFSITE_YES, t("notifications.actionYesHere"), true),
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.RETURN_OR_FINISH, [
    button(NOTIFICATION_ACTIONS.RETURN_TO_SITE, t("notifications.actionReturn")),
    button(NOTIFICATION_ACTIONS.FINISH_SHIFT, t("notifications.actionFinish")),
  ]);
}

/** Valida el payload de una respuesta: sessionId numérico positivo o null. */
function parseSessionId(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const raw = (data as Record<string, unknown>).sessionId;
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function noteOsCritical(data: Record<string, unknown> | undefined, acceptedByOs: boolean): Promise<void> {
  const kinds = criticalKindsOf(data);
  if (!kinds.length) return;
  const sessionId = parseSessionId(data);
  for (const kind of kinds) {
    await recordCriticalNotice({
      sessionId,
      kind,
      phase: "CREATED",
      channel: "OS_NOTIFICATION",
      acceptedByOs,
      feedbackShown: false,
      userAcknowledged: false,
    });
  }
}

async function acknowledgeOsCritical(data: unknown): Promise<void> {
  const kinds: CriticalNoticeKind[] = criticalKindsOf(data);
  if (!kinds.length) return;
  const sessionId = parseSessionId(data);
  for (const kind of kinds) {
    await recordCriticalNotice({
      sessionId,
      kind,
      phase: "ACKNOWLEDGED",
      channel: "OS_NOTIFICATION",
      acceptedByOs: null,
      feedbackShown: true,
      userAcknowledged: true,
    });
  }
}

function dataOf(data: unknown): Record<string, unknown> {
  return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
}

function positiveInt(data: Record<string, unknown>, key: string): number | null {
  const raw = data[key];
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function rejectIfStale(sessionId: number | null, identifier: string | undefined): Promise<boolean> {
  if (sessionId == null) return false;
  const session = await PersistenceService.getSession(sessionId);
  const open = session && session.domainStatus !== "CERRADA" && !session.bookkeeping.cancelled && !session.bookkeeping.isDeleted;
  if (open) return false;
  if (identifier) await Notifications.dismissNotificationAsync(identifier).catch(() => {});
  await NotificationService.notifyImmediate(t("notifications.staleActionTitle"), t("notifications.staleActionBody"), { kind: "STALE_ACTION" }, { identifier: "dualtracker-stale-action" });
  return true;
}

async function handleResponse(response: Notifications.NotificationResponse): Promise<void> {
  const action = response.actionIdentifier;
  const data = response.notification.request.content.data;
  const fields = dataOf(data);
  const sessionId = parseSessionId(data);
  const identifier = response.notification.request.identifier;
  LoggingService.log("AZUL", "NOTIFICACION", "INFO", "Acción de notificación recibida", { action, sessionId });
  await acknowledgeOsCritical(data).catch((error) => {
    LoggingService.log("NARANJA", "NOTIFICACION", "WARN", "No se pudo anotar el toque del aviso", serializeError(error));
  });
  try {
    const sessionBound =
      action === NOTIFICATION_ACTIONS.STAY_WORKING ||
      action === NOTIFICATION_ACTIONS.END_SESSION ||
      action === NOTIFICATION_ACTIONS.ERRAND ||
      action === NOTIFICATION_ACTIONS.RESUME ||
      action === NOTIFICATION_ACTIONS.CONFIRM_WORK_START ||
      action === NOTIFICATION_ACTIONS.TRANSIT_BACK ||
      action === NOTIFICATION_ACTIONS.TRANSIT_ARRIVED ||
      action === NOTIFICATION_ACTIONS.FINISH_SHIFT ||
      action === NOTIFICATION_ACTIONS.ARRIVAL_NOW ||
      action === NOTIFICATION_ACTIONS.ARRIVAL_DISMISS ||
      action === NOTIFICATION_ACTIONS.LUNCH_30 ||
      action === NOTIFICATION_ACTIONS.LUNCH_SKIP;
    if (sessionBound && (await rejectIfStale(sessionId, identifier))) return;
    switch (action) {
      case NOTIFICATION_ACTIONS.STAY_WORKING:
        if (sessionId) await intentSink?.({ type: "STAY_WORKING" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.END_SESSION:
        if (sessionId) await NotificationService.requestCloseFromNotification(sessionId);
        break;
      case NOTIFICATION_ACTIONS.LUNCH_30:
        if (sessionId) {
          await PersistenceService.deleteKv(KV_KEYS.LUNCH_CLOSE).catch(() => {});
          await intentSink?.({ type: "CLOSE_DAY", mode: "EXIT_CONFIRMED", lunchDeductedMinutes: 30 }, sessionId);
        }
        break;
      case NOTIFICATION_ACTIONS.LUNCH_SKIP:
        if (sessionId) {
          await PersistenceService.deleteKv(KV_KEYS.LUNCH_CLOSE).catch(() => {});
          await intentSink?.({ type: "CLOSE_DAY", mode: "EXIT_CONFIRMED", lunchDeductedMinutes: 0 }, sessionId);
        }
        break;
      case NOTIFICATION_ACTIONS.ARRIVAL_NOW:
        if (sessionId) {
          await GeofenceRuntimeService.confirmArrivalHold(sessionId);
        }
        break;
      case NOTIFICATION_ACTIONS.ARRIVAL_DISMISS:
        if (sessionId) {
          await GeofenceRuntimeService.dismissArrivalHold(sessionId);
        }
        break;
      case NOTIFICATION_ACTIONS.OTHER_WORK:
      case NOTIFICATION_ACTIONS.TRANSFER:
        uiSink?.({ openDailySetup: "transit" });
        break;
      case NOTIFICATION_ACTIONS.ERRAND:
        if (sessionId) {
          const siteId = positiveInt(fields, "siteId") ?? (await PersistenceService.getSession(sessionId))?.siteId ?? null;
          if (siteId) await intentSink?.({ type: "TRANSFER_START", toSiteId: siteId, purpose: "ERRAND" }, sessionId);
        }
        break;
      case NOTIFICATION_ACTIONS.START_DAY: {
        const siteId = positiveInt(fields, "siteId");
        if (siteId) await intentSink?.({ type: "START_DAY", siteId }, null);
        else uiSink?.({ openDailySetup: "start" });
        break;
      }
      case NOTIFICATION_ACTIONS.SILENCE_DAY:
        await NotificationService.silenceToday();
        break;
      case NOTIFICATION_ACTIONS.TRANSIT_BACK:
        if (sessionId) await intentSink?.({ type: "TRANSFER_CANCEL" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.TRANSIT_ARRIVED:
        if (sessionId) await intentSink?.({ type: "ARRIVAL_CONFIRMED" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.REPAIR:
        uiSink?.({ openHealth: true });
        break;
      case NOTIFICATION_ACTIONS.OFFSITE_YES:
        uiSink?.({ openMoveSite: true });
        break;
      case NOTIFICATION_ACTIONS.RETURN_TO_SITE:
        await PersistenceService.deleteKv(KV_KEYS.REREGISTER_EXIT_GUARD).catch(() => {});
        if (identifier) await Notifications.dismissNotificationAsync(identifier).catch(() => {});
        break;
      case NOTIFICATION_ACTIONS.FINISH_SHIFT: {
        const guard = await PersistenceService.getKv<ReregisterGuard>(KV_KEYS.REREGISTER_EXIT_GUARD);
        await PersistenceService.deleteKv(KV_KEYS.REREGISTER_EXIT_GUARD).catch(() => {});
        if (sessionId && guard && guard.sessionId === sessionId) {
          const fact: SpatialFact = {
            sessionId,
            type: "EXIT",
            lat: null,
            lon: null,
            accuracyM: null,
            timestampMs: guard.atMs,
            source: "unknown",
            reliable: true,
            reason: "REREGISTER_EXIT",
            siteId: guard.siteId,
          };
          await intentSink?.({ type: "EXIT_DETECTED", fact }, sessionId);
        }
        break;
      }
      case NOTIFICATION_ACTIONS.DAILY_SETUP:
        uiSink?.({ openDailySetup: "start" });
        break;
      case NOTIFICATION_ACTIONS.REST_TAKEN:
        if (sessionId) await intentSink?.({ type: "ACK_REST", taken: true }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.ACK_DAY:
        if (sessionId) await intentSink?.({ type: "ACK_DAY_SUMMARY", sessionId }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.CORRECT_DAY:
        uiSink?.({ correctSessionId: sessionId });
        break;
      case NOTIFICATION_ACTIONS.ORPHAN_CONTINUE:
        if (sessionId) await intentSink?.({ type: "CONTINUE_ORPHAN" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.ORPHAN_END:
        uiSink?.({ openOrphanReview: true });
        break;
      case NOTIFICATION_ACTIONS.EXTEND_SHIFT:
        uiSink?.({ openExtendConfirm: true });
        break;
      case NOTIFICATION_ACTIONS.RESUME:
        if (sessionId) await intentSink?.({ type: "RESUME" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.CONFIRM_WORK_START:
        if (sessionId) await intentSink?.({ type: "CONFIRM_WORK_START" }, sessionId);
        break;
      case NOTIFICATION_ACTIONS.TRANSFER_SUGGEST_CONFIRM: {
        const toSiteId = typeof fields.toSiteId === "number" ? fields.toSiteId : Number(fields.toSiteId);
        if (sessionId && Number.isInteger(toSiteId) && toSiteId > 0 && intentSink) {
          const open = await PersistenceService.getOpenSession().catch(() => null);
          const site = await PersistenceService.getSite(toSiteId).catch(() => null);
          if (
            open &&
            open.id === sessionId &&
            (open.domainStatus === "ACTIVA" || open.domainStatus === "SALIDA") &&
            open.siteId !== toSiteId &&
            site?.active
          ) {
            await PersistenceService.deleteKv(KV_KEYS.PENDING_EXIT).catch(() => {});
            await intentSink({ type: "TRANSFER_START", toSiteId }, sessionId);
            await intentSink({ type: "ARRIVAL_CONFIRMED" }, sessionId);
          }
        }
        await PersistenceService.deleteKv(KV_KEYS.TRANSFER_SUGGESTION).catch(() => {});
        uiSink?.({ transferSuggestion: null });
        if (identifier) await Notifications.dismissNotificationAsync(identifier).catch(() => {});
        break;
      }
      case NOTIFICATION_ACTIONS.TRANSFER_SUGGEST_DISMISS: {
        const toSiteId = typeof fields.toSiteId === "number" ? fields.toSiteId : Number(fields.toSiteId);
        if (sessionId && Number.isInteger(toSiteId) && toSiteId > 0) {
          const existing = await PersistenceService.getKv<{
            sessionId: number;
            toSiteId: number;
            toSiteAlias: string;
            detectedAtMs: number;
            dismissedAtMs?: number | null;
          }>(KV_KEYS.TRANSFER_SUGGESTION).catch(() => null);
          if (existing && existing.sessionId === sessionId && existing.toSiteId === toSiteId) {
            await PersistenceService.setKv(KV_KEYS.TRANSFER_SUGGESTION, {
              ...existing,
              dismissedAtMs: TimeAuthorityService.now(),
            }).catch(() => {});
          }
        }
        uiSink?.({ transferSuggestion: null });
        if (identifier) await Notifications.dismissNotificationAsync(identifier).catch(() => {});
        break;
      }
      default:
        if (action === Notifications.DEFAULT_ACTION_IDENTIFIER) {
          // "Una notificación de salida abre Hoy con el modal ya visible" (Producto §8).
          const kind = fields.kind;
          if (kind === "EXIT_DECISION" || kind === "EXIT_REMINDER") uiSink?.({ openExitModal: true });
          if (kind === "DAILY_REMINDER") uiSink?.({ openDailySetup: "start" });
          if (kind === "INTEGRITY" || kind === "MONITORING_STOPPED" || kind === "MOCK") uiSink?.({ openHealth: true });
          if (kind === "OFFSITE") uiSink?.({ openMoveSite: true });
          if (kind === "TRANSFER_SUGGESTION" && sessionId) {
            const toSiteId = typeof fields.toSiteId === "number" ? fields.toSiteId : Number(fields.toSiteId);
            const toSiteAlias = typeof fields.toSiteAlias === "string" ? fields.toSiteAlias : "";
            const detectedAtMs = typeof fields.detectedAtMs === "number" ? fields.detectedAtMs : TimeAuthorityService.now();
            if (Number.isInteger(toSiteId) && toSiteId > 0) {
              uiSink?.({ transferSuggestion: { sessionId, toSiteId, toSiteAlias, detectedAtMs } });
            }
          }
        }
    }
  } catch (error) {
    LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Fallo manejando acción de notificación", serializeError(error));
  }
}

export const NotificationService = {
  /** Registro de handler, canales, categorías y listener de respuestas. Idempotente. */
  async init(sinks: { intent: NotificationIntentSink; ui: NotificationUiSink }): Promise<void> {
    intentSink = sinks.intent;
    uiSink = sinks.ui;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    try {
      await ensureChannels();
      await ensureCategories();
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Fallo configurando notificaciones", serializeError(error));
    }
    if (!responseSub) {
      responseSub = Notifications.addNotificationResponseReceivedListener((r) => {
        handleResponse(r).catch(() => {});
      });
      // Respuesta que abrió la app en frío.
      const last = await Notifications.getLastNotificationResponseAsync().catch(() => null);
      if (last) await handleResponse(last);
    }
  },

  async getPermission(): Promise<PermissionState> {
    try {
      return toPermissionState(await Notifications.getPermissionsAsync());
    } catch {
      return "unknown";
    }
  },

  async requestPermission(): Promise<PermissionState> {
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === "granted") return "granted";
      return toPermissionState(await Notifications.requestPermissionsAsync());
    } catch {
      return "unknown";
    }
  },

  /**
   * Vuelve a registrar canales, botones de acción y el recordatorio diario
   * con el idioma activo. Lo llama el cambio de idioma (y el alta).
   */
  async refreshLocalization(reminderTime: string): Promise<void> {
    try {
      await ensureChannels();
      await ensureCategories();
      await NotificationService.scheduleDailyReminder(reminderTime, { force: true });
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Fallo actualizando textos de notificación", serializeError(error));
    }
  },

  /** N01. timeString "HH:mm". El silencio de hoy no cambia la hora del perfil. */
  async scheduleDailyReminder(timeString: string, opts?: { force?: boolean }): Promise<boolean> {
    const [h, m] = (timeString ?? "").split(":");
    const hour = Number(h);
    const minute = Number(m);
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      LoggingService.log("NARANJA", "ADVERTENCIA", "WARN", `Hora de recordatorio inválida: "${timeString}"`);
      return false;
    }
    // H-1/H-5: sin el alta completa no hay recordatorio diario (se programa en
    // Listo). Cubre la tarea diaria del arranque, el cambio de idioma en la
    // bienvenida y cualquier otro camino tras retirar el consentimiento o
    // repetir el alta. Se lee lo guardado, no el store.
    if (!(await onboardingCompleteOnDisk())) {
      await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});
      return false;
    }
    if ((await NotificationService.getPermission()) !== "granted") return false;
    if (!opts?.force && isSpam(`daily_${timeString}`)) return true;
    await ensureCategories().catch(() => {});
    const settings = await SettingsService.load().catch(() => null);
    const workDays = settings?.profile.workDays ?? [1, 2, 3, 4, 5];
    await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});
    if (workDays.length === 0) return false;
    const target = await reminderTarget();
    const body = target.name ? t("notifications.reminderAsk", { site: target.name }) : t("notifications.reminderAskPick");
    const targetMinutes = hour * 60 + minute;
    const sound = (settings?.profile.soundEnabled !== false) && !isQuietAtWallMinutes(targetMinutes, settings?.profile);
    const content = {
      title: reminderTitleForHour(hour),
      body,
      sound,
      categoryIdentifier: NOTIFICATION_CATEGORIES.DAILY_REMINDER,
      data: { kind: "DAILY_REMINDER", siteId: target.siteId },
    };
    const androidChannelId = await activeAndroidChannelId();
    const nowMs = TimeAuthorityService.now();
    const silence = await PersistenceService.getKv<SilenceMark>(KV_KEYS.SILENCE_DAY).catch(() => null);
    const today = corporateDateKey(nowMs);
    const skipToday = silence?.date === today;
    if (workDays.length === 7 && !skipToday) {
      await Notifications.scheduleNotificationAsync({
        identifier: DAILY_REMINDER_ID,
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: androidChannelId,
        },
      });
      return true;
    }
    const clock = corporateClock(nowMs, settings?.company.timezone);
    const offset = nextWorkdayOffsetDays(clock.weekday, workDays, clock.minutes, targetMinutes, skipToday);
    if (offset === null) return false;
    const next = addDaysKey(today, offset);
    const at = fromWallClock(next.y, next.m, next.d, hour, minute);
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_REMINDER_ID,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: androidChannelId,
      },
    });
    return true;
  },

  /** T35: silencia solo la fecha corporativa de hoy. Mañana vuelve a sonar. */
  async silenceToday(): Promise<void> {
    const settings = await SettingsService.load();
    await PersistenceService.setKv(KV_KEYS.SILENCE_DAY, { date: corporateDateKey(TimeAuthorityService.now()) } satisfies SilenceMark);
    await NotificationService.scheduleDailyReminder(settings.profile.dailyReminderTime, { force: true });
  },

  async cancelDailyReminder(): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});
  },

  /** Aviso inmediato validado (título y cuerpo no vacíos). */
  async notifyImmediate(title: string, body: string, data?: Record<string, unknown>, opts: { identifier?: string; categoryIdentifier?: string } = {}): Promise<boolean> {
    if (!title?.trim() || !body?.trim()) {
      LoggingService.log("NARANJA", "ADVERTENCIA", "WARN", "Notificación con payload inválido descartada");
      return false;
    }
    if ((await NotificationService.getPermission()) !== "granted") return false;
    if (isSpam(`imm_${title}_${body}`)) return true;
    if (opts.categoryIdentifier) await ensureCategories().catch(() => {});
    try {
      const sound = await shouldPlaySound();
      const channelId = await activeAndroidChannelId();
      await Notifications.scheduleNotificationAsync({
        identifier: opts.identifier,
        content: { title, body, data, sound, categoryIdentifier: opts.categoryIdentifier },
        trigger: channelId ? { channelId } : null,
      });
      await noteOsCritical(data, true).catch((error) => {
        LoggingService.log("NARANJA", "NOTIFICACION", "WARN", "No se pudo anotar el aviso crítico", serializeError(error));
      });
      return true;
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "Error lanzando notificación", serializeError(error));
      await noteOsCritical(data, false).catch(() => {});
      return false;
    }
  },

  /**
   * Aviso de comida (4 h 30 del día) o de descanso (3 h 30). El cuerpo de la
   * comida lleva la hora límite. «Lo tomé» no descuenta minutos.
   */
  async scheduleMealRestNotices(input: {
    sessionId: number;
    nowMs: number;
    workedMinutes: number;
    mealAlreadyStarted: boolean;
    restAcknowledged: boolean;
  }): Promise<boolean> {
    await ensureCategories().catch(() => {});
    const notices = planMealRestNotices({
      nowMs: input.nowMs,
      workedMinutes: input.workedMinutes,
      mealAlreadyStarted: input.mealAlreadyStarted,
      restAcknowledged: input.restAcknowledged,
      formatTime: (ms) => formatTime(ms),
    });
    let any = false;
    for (const n of notices) {
      const title = t(n.code === "N11" ? "notifications.mealDueTitle" : "notifications.restDueTitle");
      const body = n.code === "N11" ? t("notifications.mealDueBody", { time: formatTime(n.deadlineMs ?? input.nowMs) }) : t("notifications.restDueBody");
      const ok = await NotificationService.notifyImmediate(title, body, { kind: n.code, sessionId: input.sessionId }, {
        identifier: `dualtracker-${n.code}-${input.sessionId}`,
        ...(n.code === "N20" ? { categoryIdentifier: NOTIFICATION_CATEGORIES.REST_BREAK } : {}),
      });
      any = any || ok;
    }
    return any;
  },

  /** Decisión de salida con tres acciones (cerrar / seguir / trasladar). */
  async notifyExitDetected(sessionId: number, firstExitAtMs: number): Promise<boolean> {
    // Una tarea headless arranca un JS nuevo: los botones se registran aquí,
    // ya con el idioma hidratado, no con el que tenía el proceso anterior.
    await ensureCategories().catch(() => {});
    const session = await PersistenceService.getSession(sessionId).catch(() => null);
    const site = session?.siteId != null ? await PersistenceService.getSite(session.siteId).catch(() => null) : null;
    return NotificationService.notifyImmediate(
      t("notifications.exitTitle"),
      t("notifications.exitBody", { site: site?.alias ?? t("notifications.fgsNoSite"), time: formatTime(firstExitAtMs) }),
      { kind: "EXIT_DECISION", criticalKind: "EXIT", sessionId, siteId: session?.siteId ?? null, firstExitAtMs },
      { identifier: exitNotificationId(sessionId), categoryIdentifier: NOTIFICATION_CATEGORIES.EXIT_DETECTION },
    );
  },

  /** N10 al cerrar a mano o al confirmar el fin de una huérfana. */
  async notifyDaySummary(session: SessionRecord, preview: SessionPayrollPreview | null): Promise<boolean> {
    if (session.bookkeeping.cancelled) return false;
    const notice = daySummaryContent(session, preview);
    const correctFirst = notice.actions[0] === NOTIFICATION_ACTIONS.CORRECT_DAY;
    await ensureCategories().catch(() => {});
    return NotificationService.notifyImmediate(notice.title, notice.body, {
      kind: "DAY_SUMMARY",
      sessionId: session.id,
      actions: notice.actions,
      correctFirst,
    }, {
      identifier: `dualtracker-day-${session.id}`,
      categoryIdentifier: correctFirst ? NOTIFICATION_CATEGORIES.DAY_SUMMARY_CORRECT : NOTIFICATION_CATEGORIES.DAY_SUMMARY,
    });
  },

  /** Aviso obligatorio de los dos cierres automáticos. Si no se puede mostrar, queda un banner. */
  async notifyAutoClose(session: SessionRecord): Promise<boolean> {
    const notice = autoCloseContent(session.integrityClass, session.endAtMs);
    const sent = await NotificationService.notifyImmediate(notice.title, notice.body, {
      kind: session.integrityClass === "AUTO" ? "AUTO_CLOSE" : "CONFLICT_CLOSE",
      sessionId: session.id,
      integrityClass: session.integrityClass,
    }, { identifier: `dualtracker-autoclose-${session.id}` });
    if (!sent) {
      const banner = t("notifications.autoCloseBody");
      await PersistenceService.setKv(KV_KEYS.AUTO_CLOSE_BANNER, banner).catch(() => {});
      uiSink?.({ autoCloseBanner: banner });
      try {
        StoreActions.uiRequest({ autoCloseBanner: banner });
      } catch {
        // Una tarea headless puede no tener el store listo.
      }
    }
    return sent;
  },

  /** N16. */
  async notifyExtendShift(sessionId: number): Promise<boolean> {
    const notice = extendShiftContent();
    await ensureCategories().catch(() => {});
    return NotificationService.notifyImmediate(notice.title, notice.body, {
      kind: "EXTEND_SHIFT",
      sessionId,
      actions: notice.actions,
    }, {
      identifier: `dualtracker-extend-${sessionId}`,
      categoryIdentifier: NOTIFICATION_CATEGORIES.EXTEND_SHIFT,
    });
  },

  /** N15. */
  async notifyOrphan(sessionId: number): Promise<boolean> {
    const notice = orphanNoticeContent();
    await ensureCategories().catch(() => {});
    return NotificationService.notifyImmediate(notice.title, notice.body, {
      kind: "ORPHAN_REVIEW",
      sessionId,
      actions: notice.actions,
    }, {
      identifier: `dualtracker-orphan-${sessionId}`,
      categoryIdentifier: NOTIFICATION_CATEGORIES.ORPHAN_REVIEW,
    });
  },

  /** DT-06: programa «¿Ya empezaste?» a la hora programada si sigue en el futuro. */
  async scheduleEarlyArrivalStartPrompt(
    sessionId: number,
    scheduledHHmm: string | null | undefined,
    nowMs = TimeAuthorityService.now(),
  ): Promise<boolean> {
    const raw = (scheduledHHmm ?? "").trim();
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw);
    if (!match) return false;
    const target = new Date(nowMs);
    target.setHours(Number(match[1]), Number(match[2]), 0, 0);
    if (target.getTime() <= nowMs) return false;
    if ((await NotificationService.getPermission()) !== "granted") return false;
    await ensureCategories().catch(() => {});
    const notice = earlyArrivalStartContent();
    try {
      const channelId = await activeAndroidChannelId();
      await Notifications.scheduleNotificationAsync({
        identifier: `dualtracker-early-start-${sessionId}`,
        content: {
          title: notice.title,
          body: notice.body,
          data: { kind: "EARLY_ARRIVAL_START", sessionId, actions: notice.actions },
          sound: await shouldPlaySound(),
          categoryIdentifier: NOTIFICATION_CATEGORIES.EARLY_ARRIVAL_START,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: target, channelId },
      });
      return true;
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "No se pudo programar aviso de inicio temprano", serializeError(error));
      return false;
    }
  },

  /** N12, +30 min desde el inicio del almuerzo. */
  async scheduleLunchResume(sessionId: number, lunchStartAtMs: number): Promise<boolean> {
    const notice = lunchResumeContent();
    if ((await NotificationService.getPermission()) !== "granted") return false;
    await ensureCategories().catch(() => {});
    const when = lunchStartAtMs + LUNCH_RESUME_AFTER_MS;
    try {
      const channelId = await activeAndroidChannelId();
      await Notifications.scheduleNotificationAsync({
        identifier: `dualtracker-lunch-${sessionId}`,
        content: {
          title: notice.title,
          body: notice.body,
          data: { kind: "LUNCH_RESUME", sessionId, actions: notice.actions },
          sound: await shouldPlaySound(),
          categoryIdentifier: NOTIFICATION_CATEGORIES.LUNCH_RESUME,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(when), channelId },
      });
      return true;
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "No se pudo programar el aviso de almuerzo", serializeError(error));
      return false;
    }
  },

  /**
   * N09. Recordatorio a los 10 min. No programa un cierre: reabrir la app
   * solo muestra Salida detectada, y el cierre de 15 min sigue en el proceso
   * que mostró la hoja.
   */
  async scheduleExitReminder(sessionId: number, firstExitAtMs: number, windowMs: number): Promise<void> {
    if (windowMs <= EXIT_REMINDER_AFTER_MS) return;
    if ((await NotificationService.getPermission()) !== "granted") return;
    await ensureCategories().catch(() => {});
    const atMs = firstExitAtMs + EXIT_REMINDER_AFTER_MS;
    if (atMs <= TimeAuthorityService.now()) return;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: exitReminderId(sessionId),
        content: {
          title: t("notifications.exitSoonTitle", { time: formatTime(firstExitAtMs + windowMs) }),
          body: t("notifications.exitSoonBody"),
          data: { kind: "EXIT_REMINDER", sessionId, firstExitAtMs },
          sound: await shouldPlaySound(),
          categoryIdentifier: NOTIFICATION_CATEGORIES.EXIT_DETECTION,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(atMs),
          channelId: await activeAndroidChannelId(),
        },
      });
    } catch (error) {
      LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "No se pudo programar el recordatorio de salida", serializeError(error));
    }
  },

  async notifyArrivalHold(sessionId: number, timeLabel: string): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.arrivalHoldTitle"),
      t("notifications.arrivalHoldBody", { time: timeLabel }),
      { kind: "ARRIVAL_HOLD", sessionId },
      { identifier: `dualtracker-arrival-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.ARRIVAL_HOLD },
    );
  },

  async dismissArrivalHold(sessionId: number): Promise<void> {
    await Notifications.dismissNotificationAsync(`dualtracker-arrival-${sessionId}`).catch(() => {});
  },

  async notifyWeakGps(sessionId: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.weakGpsTitle"),
      t("notifications.weakGpsBody"),
      { kind: "WEAK_GPS", sessionId },
      { identifier: `dualtracker-weak-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.WEAK_GPS },
    );
  },

  /** N08. Más de 5 h sin almuerzo: pregunta. Si no, cierra como la app. */
  async requestCloseFromNotification(sessionId: number): Promise<void> {
    const session = await PersistenceService.getSession(sessionId);
    if (!session || session.domainStatus === "CERRADA") return;
    const start = session.actualStartAtMs ?? session.declaredStartAtMs;
    const end = session.domainStatus === "SALIDA" && session.bookkeeping.firstExitAtMs ? session.bookkeeping.firstExitAtMs : TimeAuthorityService.now();
    const declared = session.lunch.taken || session.lunch.deductedMinutes !== null;
    if (end - start > 5 * 60 * 60_000 && !declared) {
      await PersistenceService.setKv(KV_KEYS.LUNCH_CLOSE, { sessionId, deadlineMs: TimeAuthorityService.now() + 15 * 60_000 });
      await NotificationService.notifyImmediate(
        t("notifications.lunchAskTitle"),
        t("notifications.lunchAskBody"),
        { kind: "LUNCH_AT_CLOSE", sessionId },
        { identifier: `dualtracker-lunch-close-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.LUNCH_AT_CLOSE },
      );
      return;
    }
    await intentSink?.({ type: "CLOSE_DAY", mode: "EXIT_CONFIRMED" }, sessionId);
  },

  async notifyArrivalRegistered(sessionId: number, timeLabel: string): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.arrivalRegisteredTitle", { time: timeLabel }),
      t("notifications.arrivalRegisteredBody"),
      { kind: "ARRIVAL_REGISTERED", sessionId },
      { identifier: `dualtracker-arrival-${sessionId}` },
    );
  },

  async notifyOffsite(sessionId: number, address: string): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.offsiteTitle"),
      t("notifications.offsiteBody", { address }),
      { kind: "OFFSITE", sessionId },
      { identifier: `dualtracker-offsite-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.OFFSITE },
    );
  },

  async notifyStillGoing(sessionId: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.stillGoingTitle"),
      t("notifications.stillGoingBody"),
      { kind: "STILL_GOING", sessionId },
      { identifier: `dualtracker-still-${sessionId}` },
    );
  },

  async notifyTransit(sessionId: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.transitTitle"),
      t("notifications.transitBody"),
      { kind: "TRANSIT", sessionId },
      { identifier: `dualtracker-transit-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.TRANSIT },
    );
  },

  async dismissTransit(sessionId: number): Promise<void> {
    await Notifications.dismissNotificationAsync(`dualtracker-transit-${sessionId}`).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(`dualtracker-transit-${sessionId}`).catch(() => {});
  },

  async notifyTransferSuggestion(sessionId: number, toSiteId: number, toSiteAlias: string, detectedAtMs: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.transferSuggestTitle", { site: toSiteAlias }),
      t("notifications.transferSuggestBody", { site: toSiteAlias }),
      { kind: "TRANSFER_SUGGESTION", sessionId, toSiteId, toSiteAlias, detectedAtMs },
      {
        identifier: `dualtracker-transfer-suggest-${sessionId}-${toSiteId}`,
        categoryIdentifier: NOTIFICATION_CATEGORIES.TRANSFER_SUGGESTION,
      },
    );
  },

  async dismissTransferSuggestion(sessionId: number, toSiteId: number): Promise<void> {
    const id = `dualtracker-transfer-suggest-${sessionId}-${toSiteId}`;
    await Notifications.dismissNotificationAsync(id).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  },

  async notifyIntegrity(sessionId: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.integrityTitle"),
      t("notifications.integrityBody"),
      { kind: "INTEGRITY", sessionId },
      { identifier: `dualtracker-integrity-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.INTEGRITY },
    );
  },

  async notifyReturnOrFinish(sessionId: number): Promise<boolean> {
    return NotificationService.notifyImmediate(
      t("notifications.returnOrFinishTitle"),
      t("notifications.returnOrFinishBody"),
      { kind: "RETURN_OR_FINISH", sessionId },
      { identifier: `dualtracker-return-${sessionId}`, categoryIdentifier: NOTIFICATION_CATEGORIES.RETURN_OR_FINISH },
    );
  },

  async dismissExit(sessionId: number): Promise<void> {
    await Notifications.dismissNotificationAsync(exitNotificationId(sessionId)).catch(() => {});
    await Notifications.dismissNotificationAsync(exitReminderId(sessionId)).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(exitReminderId(sessionId)).catch(() => {});
  },

  dispose(): void {
    responseSub?.remove();
    responseSub = null;
  },

  __resetForTests(): void {
    responseSub?.remove();
    responseSub = null;
    intentSink = null;
    uiSink = null;
    lastScheduled.clear();
  },
};
