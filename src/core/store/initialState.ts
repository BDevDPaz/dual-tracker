/**
 * Estado inicial del store de reflejo. Portado del código heredado
 * (src/core/state/initialState.ts) y reducido a DualTrackerState.
 */
import type { DualTrackerState, SystemHealthSnapshot } from "../contracts";
import { DEFAULT_COMPANY_POLICY, DEFAULT_DEVICE_PREFS, DEFAULT_PROFILE } from "../../services/persistence/SettingsService";

export const INITIAL_HEALTH: SystemHealthSnapshot = {
  locationForeground: "unknown",
  locationBackground: "unknown",
  notifications: "unknown",
  foregroundService: "unknown",
  batteryOptimization: "unknown",
  clockDriftMs: 0,
  clockDriftExceeded: false,
  networkTime: "unknown",
  isMonitoring: false,
  lastSpatialFactAt: null,
  mockLocation: false,
  monitoringState: "IDLE",
  lastHeartbeatAt: null,
  serviceHealth: [],
  deviceIntegrity: null,
  locationTrust: null,
  monitoringCoverage: null,
  locationServicesEnabled: null,
  locationAccuracy: "unknown",
  checkedAtMs: null,
  ledger: { broken: null, acknowledgedBreaks: 0 },
  fieldCrypto: { status: "UNINITIALIZED", lostKids: [], affectedSessionIds: [], platformSupported: true },
  geofenceDiag: [],
};

export function createInitialState(): DualTrackerState {
  return {
    boot: { isRehydrating: true, lastHydratedAtMs: null, osKillDetected: false, bootError: null },
    sessions: { byId: {}, order: [], activeSessionId: null },
    sites: { byId: {}, order: [] },
    settings: { profile: { ...DEFAULT_PROFILE }, company: { ...DEFAULT_COMPANY_POLICY }, device: { ...DEFAULT_DEVICE_PREFS } },
    health: { ...INITIAL_HEALTH },
    admin: { hasPin: false, pinOrigin: "UNSET", isUnlocked: false, unlockedUntilMs: null, lockedUntilMs: null, status: "IDLE" },
    packs: { byId: {}, order: [], sharedIds: [] },
    feedback: { pending: [] },
    uiRequests: { openExitModal: false, openDailySetup: null, openExtendConfirm: false, correctSessionId: null, openOrphanReview: false, exitReopened: false, autoCloseBanner: null, transferSuggestion: null, openHealth: false, openMoveSite: false },
  };
}
