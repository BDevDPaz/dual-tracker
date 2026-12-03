/**
 * RuntimeSupervisor — PR 1 de Formalización Arquitectónica.
 * Verifica orden explícito de pasos, reporte por paso y manejo de errores sin efectos secundarios.
 */
import { createRuntimeSupervisor, RuntimeSupervisor } from "../RuntimeSupervisor";

describe("RuntimeSupervisor", () => {
  test("ejecuta Recovery → Reconciliation → HealthCheck → ResumeMonitoring en orden estricto", async () => {
    const order: string[] = [];
    const report = await RuntimeSupervisor.run("boot", {
      runRecovery: async () => {
        order.push("recovery");
        return { found: ["os_kill"], fixed: ["os_kill_recorded"] };
      },
      runReconciliation: async () => {
        order.push("reconciliation");
        return { found: ["open_session"], fixed: ["geofence_synced"] };
      },
      runHealthChecks: async () => {
        order.push("health");
        return { pending: ["clock_check"] };
      },
      resumeMonitoring: async () => {
        order.push("monitoring");
        return { fixed: ["foreground_loop_started"] };
      },
    });

    expect(order).toEqual(["recovery", "reconciliation", "health", "monitoring"]);
    expect(report.trigger).toBe("boot");
    expect(report.ok).toBe(true);
    expect(report.steps).toEqual([
      { step: "recovery", status: "ok", found: ["os_kill"], fixed: ["os_kill_recorded"], pending: [] },
      { step: "reconciliation", status: "ok", found: ["open_session"], fixed: ["geofence_synced"], pending: [] },
      { step: "health", status: "ok", found: [], fixed: [], pending: ["clock_check"] },
      { step: "monitoring", status: "ok", found: [], fixed: ["foreground_loop_started"], pending: [] },
    ]);
  });

  test("si un paso devuelve stop: true, los pasos posteriores quedan como skipped sin ejecutarse", async () => {
    const calls: string[] = [];
    const report = await RuntimeSupervisor.run("watchdog", {
      runRecovery: async () => {
        calls.push("recovery");
      },
      runReconciliation: async () => {
        calls.push("reconciliation");
        return { found: ["orphan_session"], pending: ["flagged"], stop: true };
      },
      runHealthChecks: async () => {
        calls.push("health");
      },
      resumeMonitoring: async () => {
        calls.push("monitoring");
      },
    });

    expect(calls).toEqual(["recovery", "reconciliation"]);
    expect(report.ok).toBe(true);
    expect(report.steps.map((s) => [s.step, s.status])).toEqual([
      ["recovery", "ok"],
      ["reconciliation", "ok"],
      ["health", "skipped"],
      ["monitoring", "skipped"],
    ]);
  });

  test("captura errores sin propagar efectos secundarios a pasos posteriores y expone firstError", async () => {
    const boom = new Error("fallo simulado en reconciliación");
    const sideEffects: string[] = [];
    const report = await RuntimeSupervisor.run("watchdog", {
      runRecovery: async () => {
        sideEffects.push("recovery");
      },
      runReconciliation: async () => {
        throw boom;
      },
      runHealthChecks: async () => {
        sideEffects.push("health");
      },
      resumeMonitoring: async () => {
        sideEffects.push("monitoring");
      },
    });

    expect(sideEffects).toEqual(["recovery"]);
    expect(report.ok).toBe(false);
    expect(report.firstError).toBe(boom);
    expect(report.steps).toEqual([
      { step: "recovery", status: "ok", found: [], fixed: [], pending: [] },
      { step: "reconciliation", status: "error", found: [], fixed: [], pending: ["step_failed"], error: "fallo simulado en reconciliación" },
      { step: "health", status: "skipped", found: [], fixed: [], pending: [] },
      { step: "monitoring", status: "skipped", found: [], fixed: [], pending: [] },
    ]);
  });

  test("permite invocar cada paso individualmente desde createRuntimeSupervisor", async () => {
    const sup = createRuntimeSupervisor({
      runRecovery: async () => ({ fixed: ["boot_resume"] }),
      runReconciliation: async () => ({ found: ["none"] }),
      runHealthChecks: async () => ({ fixed: ["permissions_refreshed"] }),
      resumeMonitoring: async () => ({ fixed: ["loop_started"] }),
    });

    expect(await sup.runRecovery()).toMatchObject({ step: "recovery", status: "ok", fixed: ["boot_resume"] });
    expect(await sup.runReconciliation()).toMatchObject({ step: "reconciliation", status: "ok", found: ["none"] });
    expect(await sup.runHealthChecks()).toMatchObject({ step: "health", status: "ok", fixed: ["permissions_refreshed"] });
    expect(await sup.resumeMonitoring()).toMatchObject({ step: "monitoring", status: "ok", fixed: ["loop_started"] });
  });
});
