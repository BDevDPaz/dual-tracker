/**
 * SettingsService — Persistencia (Propuesta Técnica §4.6: conservar con esquema de políticas)
 * ============================================================================
 * Se mantiene carga y guardado, pero separando:
 *   - perfil de persona (siempre editable),
 *   - política de empresa (tarifa, multiplicador, radio, correo, overtime,
 *     retención…) detrás de SecurityService,
 *   - preferencias de dispositivo (onboarding, descargo).
 * Onboarding y descargo dejan de vivir en AsyncStorage suelto (el código heredado usaba
 * dos claves sueltas): ahora se guardan en SQLite (app_kv).
 */
import type * as SQLite from "expo-sqlite";
import type {
  CompanyPolicy,
  DevicePreferences,
  PersonProfile,
  SettingsPatch,
  SettingsSnapshot,
} from "../../core/contracts";
import { DEFAULT_ARRIVAL_DWELL_MS, DEFAULT_ARRIVAL_READINGS, DEFAULT_SITE_RADIUS_METERS, MAX_ACCEPTABLE_ACCURACY_METERS } from "../../constants/geolocation";
import { parsePortalUrl } from "./employerPortal";
import {
  DEFAULT_DESTINATION_LIMIT,
  DEFAULT_EXIT_DEBOUNCE_MS,
  DEFAULT_EXIT_DECISION_WINDOW_MS,
  DEFAULT_TRACE_RETENTION_DAYS,
} from "../../config/provisional";
import { bootstrapLocaleTag, resolveLanguagePreference, type LanguagePreference } from "../../i18n/locale";
import { invalidCompanyFields, sanitizeCompanyPolicy } from "../domain/policyValidation";
import { DEFAULT_WORK_DAYS, isValidEmergencyPhone } from "../../utils/adminDraftValidation";
import { DEFAULT_PAYROLL_POLICY_ID } from "../domain/payrollPolicies";
import { setCorporateTimezone } from "../../utils/dateUtils";
import { markPersisted } from "../../core/refresh/dataRevision";
import { VibrationPref } from "../../components/ui/motion";
import { FieldCryptoService } from "./FieldCryptoService";
import { PersistenceService } from "./PersistenceService";
import { KV_KEYS } from "./schema";

/** Valores por defecto. Los de perfil/tarifa/multiplicador vienen del código heredado. */
export const DEFAULT_PROFILE: PersonProfile = {
  employeeName: "",
  hourlyRate: 25.0,
  // Fallback de producto. load() lo sustituye por el idioma del dispositivo
  // cuando el perfil aún no se ha guardado (ver resolveInitialLanguage).
  language: "es",
  dailyReminderTime: "07:00",
  // El alta parte del tema del teléfono. Una fila vieja sin `theme` sigue
  // en oscuro: ThemeContext trata el ausente como "dark".
  theme: "system",
  highContrast: false,
  emergencyContactName: "",
  emergencyContactPhone: "",
  workDays: [...DEFAULT_WORK_DAYS],
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  soundEnabled: true,
  vibrationEnabled: true,
};

export const DEFAULT_COMPANY_POLICY: CompanyPolicy = {
  // El código heredado traía "LEON'S ELECTRICAL DESIGN" en duro; aquí queda vacío
  // hasta que la zona admin lo configure.
  employerName: "",
  companyEmail: "",
  overtimeMultiplier: 1.5,
  overtimePolicyId: DEFAULT_PAYROLL_POLICY_ID,
  defaultRadiusM: DEFAULT_SITE_RADIUS_METERS,
  destinationLimit: DEFAULT_DESTINATION_LIMIT,
  traceRetentionDays: DEFAULT_TRACE_RETENTION_DAYS,
  traceMode: "PERIMETER",
  exitDebounceMs: DEFAULT_EXIT_DEBOUNCE_MS,
  exitDecisionWindowMs: DEFAULT_EXIT_DECISION_WINDOW_MS,
  employerPortalEnabled: false,
  employerPortalUrl: null,
  exitDecisionExpiry: "AUTO_IF_CONFIRMED_OUTSIDE",
  // Replica el comportamiento heredado: el tránsito se contaba dentro de la
  // jornada a tarifa normal. TODO: confirmar con el empleador.
  transitPaid: true,
  transitRateMultiplier: 1,
  transitCountsTowardOvertime: true,
  timezone: "America/Los_Angeles",
  arrivalDwellMs: DEFAULT_ARRIVAL_DWELL_MS,
  arrivalAccuracyM: MAX_ACCEPTABLE_ACCURACY_METERS,
  arrivalReadings: DEFAULT_ARRIVAL_READINGS,
  requireStartConfirmationOnArrival: true,
  scheduledShiftStartHHmm: null,
};

export const DEFAULT_DEVICE_PREFS: DevicePreferences = {
  onboardingCompleted: false,
  disclosureAcceptedVersion: null,
  disclosureAcceptedAtMs: null,
  onboardingStep: null,
};

type StoredCompany = Omit<CompanyPolicy, "companyEmail"> & { companyEmailSealed: string | null };
type StoredProfile = Omit<PersonProfile, "emergencyContactName" | "emergencyContactPhone"> & {
  emergencyContactSealed?: string | null;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
};

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
function sanitizeWorkDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_WORK_DAYS];
  const seen = new Set<number>();
  for (const d of raw) {
    if (typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6) seen.add(d);
  }
  return Array.from(seen).sort((a, b) => a - b);
}

function isValidWorkDays(raw: unknown): boolean {
  if (!Array.isArray(raw) || raw.length > 7) return false;
  const seen = new Set<number>();
  for (const d of raw) {
    if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 6 || seen.has(d)) return false;
    seen.add(d);
  }
  return true;
}

export const SettingsService = {
  async load(): Promise<SettingsSnapshot> {
    const [storedProfile, storedCompany, device] = await Promise.all([
      PersistenceService.getKv<StoredProfile>(KV_KEYS.PROFILE),
      PersistenceService.getKv<StoredCompany>(KV_KEYS.COMPANY),
      PersistenceService.getKv<DevicePreferences>(KV_KEYS.DEVICE),
    ]);

    let company: CompanyPolicy = DEFAULT_COMPANY_POLICY;
    if (storedCompany) {
      const { companyEmailSealed, ...rest } = storedCompany;
      company = sanitizeCompanyPolicy(
        {
          ...rest,
          companyEmail: (await FieldCryptoService.decrypt("settings.companyEmail", KV_KEYS.COMPANY, companyEmailSealed).catch(() => null)) ?? "",
        },
        DEFAULT_COMPANY_POLICY,
      );
    }
    setCorporateTimezone(company.timezone);

    let emergencyName = storedProfile?.emergencyContactName ?? "";
    let emergencyPhone = storedProfile?.emergencyContactPhone ?? "";
    if (storedProfile?.emergencyContactSealed) {
      const dec = await FieldCryptoService.decryptJson<{ name?: string; phone?: string }>(
        "settings.emergencyContact",
        KV_KEYS.PROFILE,
        storedProfile.emergencyContactSealed,
      ).catch(() => null);
      if (dec) {
        emergencyName = typeof dec.name === "string" ? dec.name : "";
        emergencyPhone = typeof dec.phone === "string" ? dec.phone : "";
      }
    }
    const { emergencyContactSealed: _ignoredSealed, ...profileRest } = storedProfile ?? {};

    const explicitPref: LanguagePreference | undefined =
      storedProfile?.languagePreference === "system" || storedProfile?.languagePreference === "es" || storedProfile?.languagePreference === "en"
        ? storedProfile.languagePreference
        : undefined;
    const effectivePref: LanguagePreference | undefined =
      explicitPref ?? (storedProfile?.language === "es" || storedProfile?.language === "en" ? storedProfile.language : "system");
    const resolvedProfile: PersonProfile = {
      ...DEFAULT_PROFILE,
      ...profileRest,
      emergencyContactName: emergencyName,
      emergencyContactPhone: emergencyPhone,
      workDays: sanitizeWorkDays(storedProfile?.workDays),
      quietHoursEnabled: storedProfile?.quietHoursEnabled === true,
      quietHoursStart:
        typeof storedProfile?.quietHoursStart === "string" && HHMM_RE.test(storedProfile.quietHoursStart)
          ? storedProfile.quietHoursStart
          : DEFAULT_PROFILE.quietHoursStart,
      quietHoursEnd:
        typeof storedProfile?.quietHoursEnd === "string" && HHMM_RE.test(storedProfile.quietHoursEnd)
          ? storedProfile.quietHoursEnd
          : DEFAULT_PROFILE.quietHoursEnd,
      soundEnabled: storedProfile?.soundEnabled !== false,
      vibrationEnabled: storedProfile?.vibrationEnabled !== false,
      ...(explicitPref ? { languagePreference: explicitPref } : {}),
      language: resolveLanguagePreference(effectivePref, bootstrapLocaleTag()),
    };
    VibrationPref.set(resolvedProfile.vibrationEnabled !== false);
    return {
      profile: resolvedProfile,
      company,
      device: { ...DEFAULT_DEVICE_PREFS, ...(device ?? {}) },
    };
  },

  async saveProfile(profile: PersonProfile): Promise<void> {
    const { emergencyContactName, emergencyContactPhone, ...rest } = profile;
    const name = (emergencyContactName ?? "").trim();
    const phone = (emergencyContactPhone ?? "").trim();
    const emergencyContactSealed =
      name || phone
        ? (await FieldCryptoService.encryptJson("settings.emergencyContact", KV_KEYS.PROFILE, { name, phone })).stored
        : null;
    const stored: StoredProfile = {
      ...rest,
      emergencyContactSealed,
    };
    VibrationPref.set(profile.vibrationEnabled !== false);
    await PersistenceService.setKv(KV_KEYS.PROFILE, stored);
    markPersisted("settings");
  },

  async saveCompany(company: CompanyPolicy, database?: SQLite.SQLiteDatabase): Promise<void> {
    const invalid = invalidCompanyFields(company);
    if (invalid.length) throw new Error(`INVALID_COMPANY_POLICY:${invalid.join(",")}`);
    setCorporateTimezone(company.timezone);
    const { companyEmail, ...rest } = company;
    const stored: StoredCompany = {
      ...rest,
      companyEmailSealed: (await FieldCryptoService.encrypt("settings.companyEmail", KV_KEYS.COMPANY, companyEmail)).stored,
    };
    await PersistenceService.setKv(KV_KEYS.COMPANY, stored, database);
    markPersisted("settings");
  },

  async saveDevice(device: DevicePreferences): Promise<void> {
    await PersistenceService.setKv(KV_KEYS.DEVICE, device);
    markPersisted("settings");
  },

  /**
   * Aplica un patch. Los campos de empresa exigen `adminUnlocked` (el estado de
   * desbloqueo es de sesión de UI y lo aporta la capa Aplicación).
   */
  async applyPatch(
    current: SettingsSnapshot,
    patch: SettingsPatch,
    ctx: { adminUnlocked: boolean },
  ): Promise<{ ok: true; next: SettingsSnapshot } | { ok: false; code: "ADMIN_LOCKED" | "INVALID_VALUE" | "PORTAL_URL_INVALID" }> {
    if ((patch.company || patch.device?.biometricAdminEnabled !== undefined) && !ctx.adminUnlocked) return { ok: false, code: "ADMIN_LOCKED" };
    // El historial de calendario solo cambia por el caso de uso de §5.1 (prospectivo + ledger).
    if (patch.company && "calendarHistory" in patch.company) return { ok: false, code: "INVALID_VALUE" };

    const next: SettingsSnapshot = {
      ...current,
      profile: { ...current.profile, ...(patch.profile ?? {}) },
      company: { ...current.company, ...(patch.company ?? {}) },
      device: patch.device ? { ...current.device, ...patch.device } : current.device,
    };

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.profile.dailyReminderTime)) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (!Number.isFinite(next.profile.hourlyRate) || next.profile.hourlyRate < 0) return { ok: false, code: "INVALID_VALUE" };
    if (next.profile.language !== "es" && next.profile.language !== "en") return { ok: false, code: "INVALID_VALUE" };
    if (invalidCompanyFields(next.company).length) return { ok: false, code: "INVALID_VALUE" };
    const portalUrl = next.company.employerPortalUrl ?? "";
    const portalParsed = parsePortalUrl(portalUrl);
    if (portalUrl.trim() && !portalParsed.ok) return { ok: false, code: "PORTAL_URL_INVALID" };
    if (next.company.employerPortalEnabled === true && !portalParsed.ok) return { ok: false, code: "PORTAL_URL_INVALID" };
    if (next.profile.theme !== undefined && !["system", "dark", "light"].includes(next.profile.theme)) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.highContrast !== undefined && typeof next.profile.highContrast !== "boolean") {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.comprobanteTheme !== undefined && next.profile.comprobanteTheme !== "light" && next.profile.comprobanteTheme !== "dark") {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.quietHoursEnabled !== undefined && typeof next.profile.quietHoursEnabled !== "boolean") {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.quietHoursStart !== undefined && !HHMM_RE.test(next.profile.quietHoursStart)) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.quietHoursEnd !== undefined && !HHMM_RE.test(next.profile.quietHoursEnd)) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.soundEnabled !== undefined && typeof next.profile.soundEnabled !== "boolean") {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.vibrationEnabled !== undefined && typeof next.profile.vibrationEnabled !== "boolean") {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.workDays !== undefined && !isValidWorkDays(next.profile.workDays)) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.emergencyContactName !== undefined && next.profile.emergencyContactName.trim().length > 80) {
      return { ok: false, code: "INVALID_VALUE" };
    }
    if (next.profile.emergencyContactPhone !== undefined && !isValidEmergencyPhone(next.profile.emergencyContactPhone)) {
      return { ok: false, code: "INVALID_VALUE" };
    }

    if (patch.profile) await SettingsService.saveProfile(next.profile);
    if (patch.company) await SettingsService.saveCompany(next.company);
    if (patch.device) await SettingsService.saveDevice(next.device);
    return { ok: true, next };
  },
};
