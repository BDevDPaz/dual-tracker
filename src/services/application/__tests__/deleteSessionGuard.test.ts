import { PersistenceService } from "../../persistence/PersistenceService";
import { SettingsService } from "../../persistence/SettingsService";
import { DISCLOSURE_VERSION } from "../../../i18n/legal";
import { routeIntent } from "../intentRouter";
import { HOUR } from "../../../../test/fixtures/session.fixture";
import { mustDispatch, seedWorld, startAndArrive } from "../../../../test/helpers";
import { time } from "../../../../test/time";

describe("Seguridad DELETE_SESSION y COMPLETE_ONBOARDING languagePreference", () => {
  test("DELETE_SESSION sin PIN configurado permite borrar; con PIN bloqueado devuelve ADMIN_LOCKED", async () => {
    const { siteA } = await seedWorld();
    const s1 = await startAndArrive(siteA);
    time.travel(2 * HOUR);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL" });

    // Sin PIN: permitido (modo autónomo)
    expect((await routeIntent({ type: "DELETE_SESSION", sessionId: s1.id })).ok).toBe(true);
    expect((await PersistenceService.getSession(s1.id))?.bookkeeping.isDeleted).toBe(true);

    // Nueva sesión con PIN configurado y bloqueado: exige desbloqueo admin
    time.travel(HOUR);
    const s2 = await startAndArrive(siteA);
    time.travel(2 * HOUR);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL" });

    expect((await routeIntent({ type: "SETUP_ADMIN_PIN", pin: "246810" })).ok).toBe(true);
    await routeIntent({ type: "LOCK_ADMIN" });

    const lockedRes = await routeIntent({ type: "DELETE_SESSION", sessionId: s2.id });
    expect(lockedRes).toEqual({ ok: false, code: "ADMIN_LOCKED" });
    expect((await PersistenceService.getSession(s2.id))?.bookkeeping.isDeleted).toBe(false);

    // Tras desbloquear con PIN: permite borrar
    expect((await routeIntent({ type: "UNLOCK_ADMIN", pin: "246810" })).ok).toBe(true);
    expect((await routeIntent({ type: "DELETE_SESSION", sessionId: s2.id })).ok).toBe(true);
    expect((await PersistenceService.getSession(s2.id))?.bookkeeping.isDeleted).toBe(true);
  });

  test("COMPLETE_ONBOARDING conserva languagePreference='system' si venía del alta", async () => {
    await seedWorld();
    expect((await routeIntent({ type: "ACCEPT_DISCLOSURE", version: DISCLOSURE_VERSION })).ok).toBe(true);
    await routeIntent({ type: "SET_LANGUAGE", language: "system" });
    const res = await routeIntent({
      type: "COMPLETE_ONBOARDING",
      profile: {
        employeeName: "Byron",
        hourlyRate: 20,
        language: "es",
        languagePreference: "system",
        dailyReminderTime: "07:00",
      },
    });
    expect(res.ok).toBe(true);
    const loaded = await SettingsService.load();
    expect(loaded.profile.languagePreference).toBe("system");
  });
});
