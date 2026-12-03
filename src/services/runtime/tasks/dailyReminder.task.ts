/**
 * DAILY_REMINDER (Propuesta Técnica §7.2) — trigger diario local.
 * Reprograma el recordatorio con la hora del perfil (portado de
 * scheduleDailyMorningNotification del código heredado).
 */
import { SettingsService } from "../../persistence/SettingsService";
import { NotificationService } from "../monitoring/NotificationService";

export async function runDailyReminder(): Promise<boolean> {
  const settings = await SettingsService.load();
  return NotificationService.scheduleDailyReminder(settings.profile.dailyReminderTime);
}
