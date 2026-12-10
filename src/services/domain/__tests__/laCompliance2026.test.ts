import {
  resolveActiveRulesForDate,
  validateHourlyRateAgainstFloor,
  validateLc226aElements,
} from "../laCompliance2026";
import type { PayrollStatement } from "../../../core/contracts";

describe("LA 2026-2027 Compliance Parity", () => {
  const DEC_2026 = Date.UTC(2026, 11, 10);
  const JAN_2027 = Date.UTC(2027, 0, 15);

  test("resuelve pisos salariales y tasas SDI/FICA para 2026 y 2027", () => {
    const r2026 = resolveActiveRulesForDate(DEC_2026, "LA_CITY");
    expect(r2026.stateMinWageHourly).toBe(16.9);
    expect(r2026.jurisdictionMinWageHourly).toBe(18.42);
    expect(r2026.sdiEmployeeRate).toBe(0.013);
    expect(r2026.ficaOasdiCap).toBe(184500);
    expect(r2026.roundingEnabled).toBe(false);

    const r2027 = resolveActiveRulesForDate(JAN_2027, "LA_COUNTY_UNINC");
    expect(r2027.stateMinWageHourly).toBe(17.4);
    expect(r2027.jurisdictionMinWageHourly).toBe(18.47);
    expect(r2027.sdiEmployeeRate).toBe(0.014);
    expect(r2027.ficaOasdiCap).toBe(192300);
  });

  test("valida pisos LA City ($18.42), LA County ($18.47) y CHMWO ($25.00)", () => {
    expect(validateHourlyRateAgainstFloor(18.0, DEC_2026, "LA_CITY", 8)).toEqual({
      ok: false,
      requiredFloor: 18.42,
      deficitPerHour: 0.42,
    });
    expect(validateHourlyRateAgainstFloor(18.42, DEC_2026, "LA_CITY", 8).ok).toBe(true);
    expect(validateHourlyRateAgainstFloor(18.47, DEC_2026, "LA_COUNTY_UNINC", 2).ok).toBe(true);
    expect(validateHourlyRateAgainstFloor(24.0, DEC_2026, "LA_CITY", 8, true)).toEqual({
      ok: false,
      requiredFloor: 25.0,
      deficitPerHour: 1.0,
    });
  });

  test("verifica elementos obligatorios de Lab. Code § 226(a)", () => {
    const stmt: PayrollStatement = {
      periodStart: DEC_2026,
      periodEnd: DEC_2026 + 7 * 86_400_000,
      lines: [
        {
          sessionId: 1,
          dateString: "2026-12-10",
          siteId: 1,
          kind: "REGULAR",
          minutes: 480,
          rate: 20,
          amount: 160,
          warnings: [],
        },
      ],
      regularHours: 8,
      overtimeHours: 0,
      transitHours: 0,
      lunchMinutes: 30,
      grossEstimate: 160,
      integrityRollup: {
        total: 1,
        byClass: { VALID: 1, MANUAL: 0, AUTO: 0, CONFLICT: 0 },
        hasConflict: false,
        certified: true,
      },
      policyId: "ca-la-2026",
      packHash: null,
      overtimeDailyHours: 0,
      overtimeWeeklyHours: 0,
      deductionMinutes: 0,
      sessionIds: [1],
      warnings: [],
    };

    const ok = validateLc226aElements(stmt, {
      employerLegalName: "Acme LA LLC",
      employerAddress: "100 Main St, Los Angeles, CA 90012",
      employeeName: "Juan Perez",
      employeeIdOrLast4: "4821",
      totalDeductionsAmount: 12.5,
      netWagesAmount: 147.5,
    });
    expect(ok).toEqual({ valid: true, missingElements: [] });

    const bad = validateLc226aElements(stmt, {
      employerLegalName: "",
      employerAddress: "",
      employeeName: "Juan Perez",
      employeeIdOrLast4: "",
      totalDeductionsAmount: 0,
      netWagesAmount: 160,
    });
    expect(bad.valid).toBe(false);
    expect(bad.missingElements).toContain("employer_legal_name_and_address");
    expect(bad.missingElements).toContain("employee_name_and_last4_or_id");
  });
});
