/**
 * biometricAdmin — Desbloqueo biométrico opcional fail-secure en zona admin (DT-03, PR-O1C).
 */
import * as LocalAuthentication from "expo-local-authentication";
import { time } from "../../../../test/time";
import { Store } from "../../../core/store";
import { SecurityService, type BiometricAuthPort } from "../security/SecurityService";

const setMock = (LocalAuthentication as unknown as { __setMockState: (s: { hasHardware?: boolean; isEnrolled?: boolean; success?: boolean }) => void }).__setMockState;

describe("SecurityService.unlockWithBiometrics (DT-03)", () => {
  afterEach(() => {
    SecurityService.setBiometricPort(null);
    SecurityService.lock();
  });

  test("rechaza si está deshabilitado o no hay PIN configurado", async () => {
    setMock({ hasHardware: true, isEnrolled: true, success: true });
    const disabled = await SecurityService.unlockWithBiometrics({ enabled: false, reason: "Admin" });
    expect(disabled).toEqual({ ok: false, code: "ADMIN_DENIED" });
    expect(SecurityService.isUnlocked()).toBe(false);

    const noPin = await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin" });
    expect(noPin).toEqual({ ok: false, code: "PIN_NOT_SET" });
    expect(SecurityService.isUnlocked()).toBe(false);
  });

  test("rechaza sin hardware o cuando el usuario cancela / falla (fail-secure)", async () => {
    expect((await SecurityService.setPin("159753")).ok).toBe(true);
    setMock({ hasHardware: false, isEnrolled: false, success: true });
    expect(await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin" })).toEqual({ ok: false, code: "ADMIN_DENIED" });
    expect(SecurityService.isUnlocked()).toBe(false);

    setMock({ hasHardware: true, isEnrolled: true, success: false });
    expect(await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin" })).toEqual({ ok: false, code: "ADMIN_DENIED" });
    expect(SecurityService.isUnlocked()).toBe(false);

    const throwingPort: BiometricAuthPort = {
      isAvailable: async () => true,
      authenticate: async () => {
        throw new Error("sensor error");
      },
    };
    SecurityService.setBiometricPort(throwingPort);
    expect(await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin" })).toEqual({ ok: false, code: "ERROR" });
    expect(SecurityService.isUnlocked()).toBe(false);
  });

  test("desbloquea con TTL configurable y respeta bloqueo por intentos fallidos de PIN", async () => {
    expect((await SecurityService.setPin("159753")).ok).toBe(true);
    setMock({ hasHardware: true, isEnrolled: true, success: true });

    const ok = await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin", ttlMs: 60_000 });
    expect(ok).toEqual({ ok: true, unlockedUntilMs: time.now() + 60_000 });
    expect(SecurityService.isUnlocked()).toBe(true);

    time.travel(61_000);
    expect(SecurityService.isUnlocked()).toBe(false);

    // Tras lockout por PIN fallidos, biometría también queda bloqueada.
    for (let i = 0; i < 5; i++) {
      await SecurityService.unlock("000000");
    }
    expect(Store.getState().admin.status).toBe("locked_out");
    const locked = await SecurityService.unlockWithBiometrics({ enabled: true, reason: "Admin" });
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.code).toBe("ADMIN_LOCKOUT");
  });
});
