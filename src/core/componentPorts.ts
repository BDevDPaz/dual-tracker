import { FUTURE_TIME_TOLERANCE_MS } from "../config/provisional";
import type { CompanyPolicy, PayrollRates, SessionPayrollPreview, SessionRecord } from "./contracts";

export interface ComponentPorts {
  futureCeiling: () => number;
  previewSession: (session: SessionRecord, rates: PayrollRates, company: CompanyPolicy, nowMs: number) => SessionPayrollPreview | null;
  logComponentError: (message: string, detail: string) => void;
  markCriticalFeedbackShown: (code: string, sessionId: number | null, acknowledged: boolean) => void;
}

let ports: ComponentPorts = {
  futureCeiling: () => Date.now() + FUTURE_TIME_TOLERANCE_MS,
  previewSession: () => null,
  logComponentError: () => undefined,
  markCriticalFeedbackShown: () => undefined,
};

export function setComponentPorts(next: Partial<ComponentPorts>): void {
  ports = { ...ports, ...next };
}

export function getComponentPorts(): ComponentPorts {
  return ports;
}
