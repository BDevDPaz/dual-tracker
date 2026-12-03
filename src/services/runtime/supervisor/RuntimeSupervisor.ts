/**
 * RuntimeSupervisor — Fachada de coordinación del runtime (Formalización PR 1).
 *
 * Coordina la secuencia explícita:
 *   Recovery → Reconciliation → HealthCheck → ResumeMonitoring
 *
 * Regla anti-God-Object:
 *   - Solo orquesta los pasos delegados y devuelve el resultado por paso.
 *   - No implementa reglas de negocio ni importa SQLite, Expo, geocercas o persistencia.
 */

export type SupervisionStepName = "recovery" | "reconciliation" | "health" | "monitoring";
export type SupervisionStepStatus = "ok" | "skipped" | "error";

export interface StepOutcome {
  found?: string[];
  fixed?: string[];
  pending?: string[];
  /** Detiene el ciclo actual sin ejecutar los pasos siguientes (quedan como skipped). */
  stop?: boolean;
}

export interface StepReport {
  step: SupervisionStepName;
  status: SupervisionStepStatus;
  found: string[];
  fixed: string[];
  pending: string[];
  error?: string;
}

export interface SupervisionReport {
  trigger: "boot" | "watchdog";
  ok: boolean;
  steps: StepReport[];
  firstError?: unknown;
}

export interface RuntimeSupervisorDelegates {
  runRecovery: () => Promise<StepOutcome | void>;
  runReconciliation: () => Promise<StepOutcome | void>;
  runHealthChecks: () => Promise<StepOutcome | void>;
  resumeMonitoring: () => Promise<StepOutcome | void>;
}

const STEP_ORDER: readonly SupervisionStepName[] = [
  "recovery",
  "reconciliation",
  "health",
  "monitoring",
];

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function skippedStep(step: SupervisionStepName): StepReport {
  return { step, status: "skipped", found: [], fixed: [], pending: [] };
}

async function executeStep(
  step: SupervisionStepName,
  fn: () => Promise<StepOutcome | void>,
): Promise<{ report: StepReport; stop: boolean; rawError?: unknown }> {
  try {
    const out = await fn();
    return {
      report: {
        step,
        status: "ok",
        found: out?.found ? [...out.found] : [],
        fixed: out?.fixed ? [...out.fixed] : [],
        pending: out?.pending ? [...out.pending] : [],
      },
      stop: out?.stop === true,
    };
  } catch (error) {
    return {
      report: {
        step,
        status: "error",
        found: [],
        fixed: [],
        pending: ["step_failed"],
        error: errorMessage(error),
      },
      stop: true,
      rawError: error,
    };
  }
}

export function createRuntimeSupervisor(delegates: RuntimeSupervisorDelegates) {
  const runners: Record<SupervisionStepName, () => Promise<StepOutcome | void>> = {
    recovery: delegates.runRecovery,
    reconciliation: delegates.runReconciliation,
    health: delegates.runHealthChecks,
    monitoring: delegates.resumeMonitoring,
  };

  return {
    async runRecovery(): Promise<StepReport> {
      return (await executeStep("recovery", runners.recovery)).report;
    },
    async runReconciliation(): Promise<StepReport> {
      return (await executeStep("reconciliation", runners.reconciliation)).report;
    },
    async runHealthChecks(): Promise<StepReport> {
      return (await executeStep("health", runners.health)).report;
    },
    async resumeMonitoring(): Promise<StepReport> {
      return (await executeStep("monitoring", runners.monitoring)).report;
    },
    async run(trigger: "boot" | "watchdog"): Promise<SupervisionReport> {
      const steps: StepReport[] = [];
      let stopped = false;
      let firstError: unknown;

      for (const step of STEP_ORDER) {
        if (stopped) {
          steps.push(skippedStep(step));
          continue;
        }
        const res = await executeStep(step, runners[step]);
        steps.push(res.report);
        if (res.rawError !== undefined && firstError === undefined) {
          firstError = res.rawError;
        }
        if (res.stop) stopped = true;
      }

      return {
        trigger,
        ok: firstError === undefined,
        steps,
        ...(firstError !== undefined ? { firstError } : {}),
      };
    },
  };
}

export const RuntimeSupervisor = {
  create: createRuntimeSupervisor,
  run(trigger: "boot" | "watchdog", delegates: RuntimeSupervisorDelegates): Promise<SupervisionReport> {
    return createRuntimeSupervisor(delegates).run(trigger);
  },
};
