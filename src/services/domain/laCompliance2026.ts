/**
 * Paridad normativa LA 2026–2027 y validación de Lab. Code § 226(a).
 * ============================================================================
 * Sincronizado con `rule_version_registry` y `PrePayrollAuditGate` de Labor OS
 * (`GET /v1/rules/active`) sin alterar `contentHash` de packs existentes.
 */
import type { PayrollStatement } from "../../core/contracts";

export type LaJurisdiction = "LA_CITY" | "LA_COUNTY_UNINC" | "CA_OTHER";

export interface ActiveRuleVersion {
  ruleVersionId: string;
  jurisdiction: LaJurisdiction;
  is2027: boolean;
  stateMinWageHourly: number;
  jurisdictionMinWageHourly: number;
  chmwoHotelMinWageHourly: number;
  sdiEmployeeRate: number;
  ficaOasdiCap: number;
  roundingEnabled: false;
}

export interface FloorCheckResult {
  ok: boolean;
  requiredFloor: number;
  deficitPerHour: number;
}

export interface Lc226aMetadata {
  employerLegalName: string;
  employerAddress: string;
  employeeName: string;
  employeeIdOrLast4: string;
  totalDeductionsAmount: number;
  netWagesAmount: number;
}

export interface Lc226aAuditResult {
  valid: boolean;
  missingElements: string[];
}

const JAN_1_2027_UTC_MS = Date.UTC(2027, 0, 1, 0, 0, 0, 0);

export function resolveActiveRulesForDate(
  payDateMs: number,
  jurisdiction: LaJurisdiction = "LA_CITY",
): ActiveRuleVersion {
  const is2027 = payDateMs >= JAN_1_2027_UTC_MS;
  const stateMinWageHourly = is2027 ? 17.4 : 16.9;
  const jurisdictionMinWageHourly =
    jurisdiction === "LA_CITY" ? 18.42 : jurisdiction === "LA_COUNTY_UNINC" ? 18.47 : stateMinWageHourly;

  return {
    ruleVersionId: `${jurisdiction}_${is2027 ? "2027" : "2026"}_V1`,
    jurisdiction,
    is2027,
    stateMinWageHourly,
    jurisdictionMinWageHourly,
    chmwoHotelMinWageHourly: 25.0,
    sdiEmployeeRate: is2027 ? 0.014 : 0.013,
    ficaOasdiCap: is2027 ? 192300 : 184500,
    roundingEnabled: false,
  };
}

export function validateHourlyRateAgainstFloor(
  hourlyRate: number,
  payDateMs: number,
  jurisdiction: LaJurisdiction,
  weeklyHours: number,
  isHotelChmwo = false,
): FloorCheckResult {
  const rules = resolveActiveRulesForDate(payDateMs, jurisdiction);
  let requiredFloor = rules.stateMinWageHourly;
  if (jurisdiction !== "CA_OTHER" && weeklyHours >= 2) {
    requiredFloor = Math.max(requiredFloor, rules.jurisdictionMinWageHourly);
  }
  if (isHotelChmwo) {
    requiredFloor = Math.max(requiredFloor, rules.chmwoHotelMinWageHourly);
  }
  const deficitPerHour = hourlyRate < requiredFloor ? Number((requiredFloor - hourlyRate).toFixed(2)) : 0;
  return {
    ok: hourlyRate >= requiredFloor,
    requiredFloor,
    deficitPerHour,
  };
}

export function validateLc226aElements(
  statement: PayrollStatement,
  meta: Lc226aMetadata,
): Lc226aAuditResult {
  const missingElements: string[] = [];

  if (!Number.isFinite(statement.grossEstimate) || statement.grossEstimate < 0) {
    missingElements.push("gross_wages_earned");
  }
  const totalHours = statement.regularHours + statement.overtimeHours + statement.transitHours;
  if (!Number.isFinite(totalHours) || totalHours < 0) {
    missingElements.push("total_hours_worked");
  }
  if (!Number.isFinite(meta.totalDeductionsAmount) || meta.totalDeductionsAmount < 0) {
    missingElements.push("all_deductions");
  }
  if (!Number.isFinite(meta.netWagesAmount) || meta.netWagesAmount < 0) {
    missingElements.push("net_wages_earned");
  }
  if (!Number.isFinite(statement.periodStart) || !Number.isFinite(statement.periodEnd) || statement.periodEnd < statement.periodStart) {
    missingElements.push("inclusive_dates_of_pay_period");
  }
  if (!meta.employeeName.trim() || !meta.employeeIdOrLast4.trim()) {
    missingElements.push("employee_name_and_last4_or_id");
  }
  if (!meta.employerLegalName.trim() || !meta.employerAddress.trim()) {
    missingElements.push("employer_legal_name_and_address");
  }
  const hasHourlyLines = statement.lines.some((l) => l.kind !== "LUNCH_DEDUCTION" && l.kind !== "PAUSE_DEDUCTION" && l.rate > 0);
  if (statement.lines.length > 0 && totalHours > 0 && !hasHourlyLines) {
    missingElements.push("all_applicable_hourly_rates_and_hours");
  }

  return {
    valid: missingElements.length === 0,
    missingElements,
  };
}
