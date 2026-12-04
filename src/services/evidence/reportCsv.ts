/**
 * reportCsv — Exportación CSV compatible con Excel ES/EN (Deuda técnica DT-02, PR-O1B).
 *
 * Pura y de solo lectura: nunca sella ni modifica `packHash` / `contentHash`.
 *  - Prefijo UTF-8 BOM (`\uFEFF`) para apertura directa en Excel sin romper acentos.
 *  - Delimitador `;` por defecto en español y `,` en inglés (sobreescribible).
 *  - Escape RFC 4180 + defensa contra inyección de fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
 */
import type { PayrollLine, PayrollStatement, SessionRecord, Site } from "../../core/contracts";
import { formatDate, formatTime } from "../../utils/dateUtils";

export type CsvDelimiter = "," | ";";

export interface BuildCsvInput {
  statement: PayrollStatement;
  sessions: SessionRecord[];
  sites: Site[];
  locale: "es" | "en";
  delimiter?: CsvDelimiter;
}

const FORMULA_LEAD = /^[=+\-@\t\r]/;

export function escapeCsvCell(raw: string | number | null | undefined, delimiter: CsvDelimiter): string {
  if (raw === null || raw === undefined) return "";
  let s = String(raw);
  if (typeof raw === "string" && FORMULA_LEAD.test(s)) {
    s = "'" + s;
  }
  const needsQuotes = s.includes(delimiter) || s.includes('"') || s.includes("\n") || s.includes("\r");
  if (!needsQuotes) return s;
  return `"${s.replace(/"/g, '""')}"`;
}

function formatNum(value: number, digits = 2): string {
  return Number.isFinite(value) ? value.toFixed(digits) : "0.00";
}

function sumMinutes(lines: PayrollLine[], kind: PayrollLine["kind"]): number {
  return lines.filter((l) => l.kind === kind).reduce((acc, l) => acc + l.minutes, 0);
}

function sumAmount(lines: PayrollLine[]): number {
  return lines.reduce((acc, l) => acc + l.amount, 0);
}

export function buildPayrollRangeCsv(input: BuildCsvInput): string {
  const delimiter: CsvDelimiter = input.delimiter ?? (input.locale === "es" ? ";" : ",");
  const lang = input.locale;
  const siteMap = new Map<number, string>();
  for (const site of input.sites) {
    siteMap.set(site.id, site.alias?.trim() || site.address || `#${site.id}`);
  }

  const headers =
    lang === "es"
      ? [
          "Fecha",
          "ID_Sesion",
          "Destino",
          "Entrada",
          "Salida",
          "Pausas_min",
          "Almuerzo_min",
          "Traslado_min",
          "Regulares_h",
          "Extra_h",
          "Doble_tiempo_h",
          "Importe_USD",
          "Integridad",
          "Estado",
        ]
      : [
          "Date",
          "Session_ID",
          "Site",
          "Clock_In",
          "Clock_Out",
          "Breaks_min",
          "Lunch_min",
          "Transit_min",
          "Regular_h",
          "Overtime_h",
          "Double_time_h",
          "Amount_USD",
          "Integrity",
          "Status",
        ];

  const rows: string[][] = [headers];
  const linesBySession = new Map<number, PayrollLine[]>();
  for (const line of input.statement.lines) {
    const arr = linesBySession.get(line.sessionId) ?? [];
    arr.push(line);
    linesBySession.set(line.sessionId, arr);
  }

  const ordered = [...input.sessions].sort(
    (a, b) => (a.actualStartAtMs ?? a.declaredStartAtMs) - (b.actualStartAtMs ?? b.declaredStartAtMs),
  );

  for (const s of ordered) {
    const sLines = linesBySession.get(s.id) ?? [];
    const startMs = s.actualStartAtMs ?? s.declaredStartAtMs;
    const endMs = s.endAtMs;
    const siteName = s.siteId !== null ? siteMap.get(s.siteId) ?? `#${s.siteId}` : "—";
    const pauseMin = Math.round(s.totalPausedMs / 60_000);
    const lunchMin = s.lunch.deductedMinutes ?? 0;
    const transitMin = sumMinutes(sLines, "TRANSIT");
    const regHours = sumMinutes(sLines, "REGULAR") / 60;
    const otHours = (sumMinutes(sLines, "OVERTIME_DAILY") + sumMinutes(sLines, "OVERTIME_WEEKLY")) / 60;
    const dtHours = sumMinutes(sLines, "OVERTIME_DOUBLE") / 60;
    const amount = sumAmount(sLines);

    rows.push([
      formatDate(startMs, { lang }),
      String(s.id),
      siteName,
      formatTime(startMs, { lang }),
      endMs != null ? formatTime(endMs, { lang }) : "—",
      String(pauseMin),
      String(lunchMin),
      String(transitMin),
      formatNum(regHours),
      formatNum(otHours),
      formatNum(dtHours),
      formatNum(amount),
      s.integrityClass,
      s.domainStatus,
    ]);
  }

  rows.push([
    "TOTAL",
    String(ordered.length),
    "",
    "",
    "",
    "",
    String(input.statement.lunchMinutes),
    String(Math.round(input.statement.transitHours * 60)),
    formatNum(input.statement.regularHours),
    formatNum(input.statement.overtimeHours),
    formatNum(input.statement.overtimeDoubleHours ?? 0),
    formatNum(input.statement.grossEstimate),
    input.statement.integrityRollup.certified ? "CERTIFIED" : "UNVERIFIED",
    input.statement.policyId,
  ]);

  const body = rows.map((row) => row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter)).join("\r\n");
  return "\uFEFF" + body + "\r\n";
}
