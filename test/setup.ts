/**
 * Setup común de Jest (Propuesta de calidad §5 y §6):
 *  - TZ=UTC y época fija 2026-09-26T15:00:00.000Z inyectada en TimeAuthority.
 *  - Dobles de Expo cableados AQUÍ (no en cada spec), uno por paquete.
 *  - Silencio de logs (salvo en tests de LoggingService).
 *  - Reset de singletons: candados del ConcurrencyGuard, anti-rebote de geocerca,
 *    store, SQLite en memoria.
 */
process.env.TZ = "UTC";

jest.mock("expo-sqlite", () => require("./mocks/expo-sqlite"));
jest.mock("expo-location", () => require("./mocks/expo-location"));
jest.mock("expo-task-manager", () => require("./mocks/expo-task-manager"));
jest.mock("expo-notifications", () => require("./mocks/expo-notifications"));
jest.mock("expo-crypto", () => require("./mocks/expo-crypto"));
jest.mock("expo-file-system", () => require("./mocks/expo-file-system"));
jest.mock("expo-print", () => require("./mocks/expo-print"));
jest.mock("expo-secure-store", () => require("./mocks/expo-secure-store"));
jest.mock("expo-local-authentication", () => require("./mocks/expo-local-authentication"));
// Bordes nativos adicionales usados por servicios de runtime/evidencia.
jest.mock("expo-battery", () => require("./mocks/expo-battery"));
jest.mock("expo-application", () => require("./mocks/expo-application"));
jest.mock("expo-device", () => require("./mocks/expo-device"));
jest.mock("expo-background-task", () => require("./mocks/expo-background-task"));
jest.mock("expo-sharing", () => require("./mocks/expo-sharing"));
jest.mock("expo-mail-composer", () => require("./mocks/expo-mail-composer"));
jest.mock("expo-clipboard", () => require("./mocks/expo-clipboard"));
jest.mock("expo-blur", () => require("./mocks/expo-blur"));
jest.mock("react-native-safe-area-context", () => require("./mocks/react-native-safe-area-context"));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));
jest.mock("@expo/vector-icons", () => require("./mocks/expo-vector-icons"));

import { time } from "./time";
import { CREATE_TABLES_SQL } from "../src/services/persistence/schema";
import { ConcurrencyGuardService } from "../src/services/domain/ConcurrencyGuardService";
import { GeofenceRuntimeService } from "../src/services/runtime/monitoring/GeofenceRuntimeService";
import { ForegroundWorkService } from "../src/services/runtime/monitoring/ForegroundWorkService";
import { __resetMonitoringRecoveryForTests } from "../src/services/runtime/recovery/monitoringRecovery";
import { Store } from "../src/core/store";
import { FieldCryptoService } from "../src/services/persistence/FieldCryptoService";

const RESETTABLE = [
  "expo-location",
  "expo-task-manager",
  "expo-notifications",
  "expo-file-system",
  "expo-print",
  "expo-secure-store",
  "expo-local-authentication",
  "expo-battery",
  "expo-application",
  "expo-device",
  "expo-background-task",
  "expo-sharing",
  "expo-mail-composer",
  "expo-clipboard",
  "react-native-safe-area-context",
];

beforeEach(async () => {
  time.reset();
  // Mismo cable que boot.ensureRuntimeReady: los specs leen sesiones sin pasar por boot.
  const { setQuarantineAppender } = require("../src/services/persistence/PersistenceService") as typeof import("../src/services/persistence/PersistenceService");
  const { IntegrityLedgerService } = require("../src/services/domain/IntegrityLedgerService") as typeof import("../src/services/domain/IntegrityLedgerService");
  setQuarantineAppender((draft, db) => IntegrityLedgerService.append(draft, db));
  ConcurrencyGuardService.__resetForTests();
  GeofenceRuntimeService.__resetForTests();
  ForegroundWorkService.__resetForTests();
  (require("../src/services/runtime/monitoring/NotificationService") as typeof import("../src/services/runtime/monitoring/NotificationService")).NotificationService.__resetForTests();
  __resetMonitoringRecoveryForTests();
  (require("../src/services/runtime/health/deviceIntegrity") as typeof import("../src/services/runtime/health/deviceIntegrity")).__setDeviceProbeForTests(null);
  Store.reset();
  (require("../src/services/domain/SiteRegistryService") as typeof import("../src/services/domain/SiteRegistryService")).SiteRegistryService.setReverseGeocoder(null);
  FieldCryptoService.__resetForTests();
  (require("../src/core/refresh/dataRevision") as typeof import("../src/core/refresh/dataRevision")).__resetForTests();
  (require("../src/services/application/refreshMirror") as typeof import("../src/services/application/refreshMirror")).__resetForTests();
  (require("../src/components/ui/motion") as typeof import("../src/components/ui/motion")).ReduceMotionPref.__reset();
  (require("../src/components/ui/motion") as typeof import("../src/components/ui/motion")).ReduceTransparencyPref.__reset();
  (require("../src/components/feedback/blockingModals") as typeof import("../src/components/feedback/blockingModals")).BlockingModals.__reset();
  for (const m of RESETTABLE) (require(m) as { __reset?: () => void }).__reset?.();
  await (require("expo-sqlite") as typeof import("./mocks/expo-sqlite")).__resetAll(CREATE_TABLES_SQL);
  await (require("../src/support/memory") as typeof import("../src/support/memory")).__resetSupportMemoryForTests();
  await (require("../src/support/tips") as typeof import("../src/support/tips")).__resetTipsForTests();
  await (require("../src/support/practice") as typeof import("../src/support/practice")).__resetPracticeForTests();
  (require("../src/services/evidence/TimeAuthorityService") as typeof import("../src/services/evidence/TimeAuthorityService")).TimeAuthorityService.__resetForTests();
  (require("../src/services/evidence/packSignature") as typeof import("../src/services/evidence/packSignature")).__resetPackSignatureForTests();
  (require("../src/config/employerKeyAnchor") as typeof import("../src/config/employerKeyAnchor")).__setEmployerKeyAnchorForTests(null);
  (require("../src/services/evidence/clockSample") as typeof import("../src/services/evidence/clockSample")).__resetClockSampleForTests();

  const testPath = expect.getState().testPath ?? "";
  if (!/LoggingService/.test(testPath)) {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
  }
});

afterEach(() => {
  // Ningún temporizador de debounce vivo entre casos (evita handles abiertos).
  GeofenceRuntimeService.__resetForTests();
  (require("../src/services/runtime/monitoring/NotificationService") as typeof import("../src/services/runtime/monitoring/NotificationService")).NotificationService.__resetForTests();
  (require("../src/core/refresh/dataRevision") as typeof import("../src/core/refresh/dataRevision")).__resetForTests();
  // Un test que deja el idioma en EN no puede teñir el siguiente.
  (require("../src/i18n") as typeof import("../src/i18n")).setLanguage("es");
  (require("../src/utils/dateUtils") as typeof import("../src/utils/dateUtils")).setCorporateTimezone("America/Los_Angeles");
});

// Puertos de componentes para pruebas unitarias sin boot().
import { setComponentPorts } from "../src/core/componentPorts";
import { PayrollEngineService } from "../src/services/domain/PayrollEngineService";
setComponentPorts({
  previewSession: (session, rates, company, nowMs) => PayrollEngineService.previewSession(session, rates, company, nowMs),
});
