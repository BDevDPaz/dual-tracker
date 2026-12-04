/**
 * reportCsv — Pruebas de exportación CSV compatible con Excel ES/EN (DT-02, PR-O1B).
 */
import * as Sharing from "expo-sharing";
import { seedWorld, startAndArrive, mustDispatch } from "../../../../test/helpers";
import { time } from "../../../../test/time";
import { exportRangeCsv, previewPayroll } from "../../application/useCases/generateWeeklyPayroll";
import { IntegrityLedgerService } from "../../domain/IntegrityLedgerService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { buildPayrollRangeCsv, escapeCsvCell } from "../reportCsv";

describe("reportCsv (DT-02)", () => {
  test("antepone BOM UTF-8, usa ; en ES y , en EN", async () => {
    const { siteA } = await seedWorld();
    const s = await startAndArrive(siteA);
    time.travel(4 * 60 * 60_000);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 });
    const closed = (await PersistenceService.getSession(s.id))!;
    const sites = await PersistenceService.listSites({ includeArchived: true });
    const statement = await previewPayroll(closed.declaredStartAtMs - 1000, closed.endAtMs! + 1000);

    const esCsv = buildPayrollRangeCsv({ statement, sessions: [closed], sites, locale: "es" });
    expect(esCsv.startsWith("\uFEFF")).toBe(true);
    expect(esCsv.split("\r\n")[0]).toContain("Fecha;ID_Sesion;Destino");

    const enCsv = buildPayrollRangeCsv({ statement, sessions: [closed], sites, locale: "en" });
    expect(enCsv.startsWith("\uFEFF")).toBe(true);
    expect(enCsv.split("\r\n")[0]).toContain("Date,Session_ID,Site");
  });

  test("escapa comillas, delimitadores e inyección de fórmulas Excel", () => {
    expect(escapeCsvCell('Obra "Norte"; Sur', ";")).toBe('"Obra ""Norte""; Sur"');
    expect(escapeCsvCell("=CMD()", ",")).toBe("'=CMD()");
    expect(escapeCsvCell("+SUM(A1:A2)", ";")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("@HYPERLINK", ",")).toBe("'@HYPERLINK");
    expect(escapeCsvCell(-10, ",")).toBe("-10");
  });

  test("la fila TOTAL cuadra con PayrollStatement", async () => {
    const { siteA } = await seedWorld();
    const s = await startAndArrive(siteA);
    time.travel(9 * 60 * 60_000);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 30 });
    const closed = (await PersistenceService.getSession(s.id))!;
    const sites = await PersistenceService.listSites({ includeArchived: true });
    const statement = await previewPayroll(closed.declaredStartAtMs - 1000, closed.endAtMs! + 1000);

    const csv = buildPayrollRangeCsv({ statement, sessions: [closed], sites, locale: "en" });
    const lines = csv.trim().split("\r\n");
    const totalCols = lines[lines.length - 1].split(",");
    expect(totalCols[0]).toBe("TOTAL");
    expect(totalCols[8]).toBe(statement.regularHours.toFixed(2));
    expect(totalCols[9]).toBe(statement.overtimeHours.toFixed(2));
    expect(totalCols[11]).toBe(statement.grossEstimate.toFixed(2));
  });

  test("exportRangeCsv comparte el archivo sin sellar ni escribir en el ledger", async () => {
    const { siteA } = await seedWorld();
    const s = await startAndArrive(siteA);
    time.travel(3 * 60 * 60_000);
    await mustDispatch({ type: "CLOSE_DAY", mode: "MANUAL", lunchDeductedMinutes: 0 });
    const closed = (await PersistenceService.getSession(s.id))!;
    const beforeLedger = (await IntegrityLedgerService.listForSession(s.id)).length;
    const shareSpy = jest.spyOn(Sharing, "shareAsync").mockResolvedValue();

    const res = await exportRangeCsv(closed.declaredStartAtMs - 1000, closed.endAtMs! + 1000);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.name).toMatch(/\.csv$/);
    expect(shareSpy).toHaveBeenCalledWith(expect.stringMatching(/\.csv$/), expect.objectContaining({ mimeType: "text/csv" }));
    expect((await IntegrityLedgerService.listForSession(s.id)).length).toBe(beforeLedger);
    expect(await PersistenceService.listPacks()).toHaveLength(0);
  });
});
