/**
 * DT-08 — Tramos homogéneos de jornada (SITE_WORK / TRANSIT / TRANSIT_CANCELLED).
 * Adaptador puro sobre SessionRecord: garantiza no-solape y como máximo un
 * tramo abierto (`endAtMs === null`), manteniendo compatibilidad 1:1 con
 * `transitSegments[]` y expedientes históricos v1–v6.
 */
import type { CompanyPolicy, SessionRecord, TransitSegment, WorkSegment } from "../../core/contracts";
import { originSiteId } from "./siteVisits";
import { TransitPolicyService, transitIgnored } from "./TransitPolicyService";

const DEFAULT_COMPANY_FALLBACK: Pick<
  CompanyPolicy,
  "transitPaid" | "transitRateMultiplier" | "transitCountsTowardOvertime"
> = {
  transitPaid: true,
  transitRateMultiplier: 1,
  transitCountsTowardOvertime: true,
};

function workId(prefix: string, index: number): string {
  return `${prefix}-${index}`;
}

function toTransitKind(seg: TransitSegment): "TRANSIT" | "TRANSIT_CANCELLED" {
  return seg.cancelled ? "TRANSIT_CANCELLED" : "TRANSIT";
}

function resolveTransitTerms(
  seg: TransitSegment,
  company: Pick<CompanyPolicy, "transitPaid" | "transitRateMultiplier" | "transitCountsTowardOvertime">,
): { paid: boolean; rateMultiplier: number; countsTowardOvertime: boolean } {
  if (seg.cancelled && seg.paid !== true) {
    return { paid: false, rateMultiplier: 0, countsTowardOvertime: false };
  }
  const d = TransitPolicyService.decide(seg, company as CompanyPolicy);
  return {
    paid: d.paid,
    rateMultiplier: d.paid ? d.rateMultiplier : 0,
    countsTowardOvertime: d.paid && d.countsTowardOvertime,
  };
}

/**
 * Deriva la secuencia ordenada y sin solape de tramos homogéneos de una sesión.
 * Si `boundEndMs` se aporta (p. ej. `nowMs` en nómina o vista previa), acota el
 * extremo derecho a `boundEndMs` manteniendo `endAtMs === null` solo si no se
 * pasó cota.
 */
export function deriveWorkSegments(
  session: SessionRecord,
  company: Pick<CompanyPolicy, "transitPaid" | "transitRateMultiplier" | "transitCountsTowardOvertime"> = DEFAULT_COMPANY_FALLBACK,
  boundEndMs?: number,
): WorkSegment[] {
  if (session.segments && session.segments.length > 0 && boundEndMs === undefined) {
    return session.segments;
  }
  const b = session.bookkeeping;
  if (b.isDeleted || b.cancelled) return [];
  const startMs = session.actualStartAtMs ?? session.declaredStartAtMs;
  if (session.domainStatus === "ESPERANDO" && session.actualStartAtMs === null) return [];

  const resolvedEnd =
    session.endAtMs ??
    (session.domainStatus === "SALIDA" && b.firstExitAtMs ? b.firstExitAtMs : boundEndMs ?? null);

  if (resolvedEnd !== null && resolvedEnd <= startMs) return [];

  const segs = session.transitSegments
    .filter((t) => !t.suppressed)
    .slice()
    .sort((a, c) => a.startAtMs - c.startAtMs);

  const out: WorkSegment[] = [];
  let cursor = startMs;
  let currentSiteId: number | null = originSiteId(session);
  let idx = 0;

  for (const t of segs) {
    if (resolvedEnd !== null && t.startAtMs >= resolvedEnd) break;
    const rawStart = Math.max(t.startAtMs, cursor);
    const tStart = resolvedEnd !== null ? Math.min(rawStart, resolvedEnd) : rawStart;

    if (tStart > cursor) {
      out.push({
        id: workId("work", ++idx),
        kind: "SITE_WORK",
        siteId: currentSiteId,
        startAtMs: cursor,
        endAtMs: tStart,
        paid: true,
        rateMultiplier: 1,
        countsTowardOvertime: true,
      });
    }

    const tEnd =
      t.endAtMs === null
        ? resolvedEnd
        : Math.max(tStart, resolvedEnd !== null ? Math.min(t.endAtMs, resolvedEnd) : t.endAtMs);

    if (tEnd === null || tEnd > tStart || !transitIgnored(t)) {
      const terms = resolveTransitTerms(t, company);
      out.push({
        id: t.id,
        kind: toTransitKind(t),
        siteId: t.toSiteId,
        startAtMs: tStart,
        endAtMs: tEnd,
        paid: terms.paid,
        rateMultiplier: terms.rateMultiplier,
        countsTowardOvertime: terms.countsTowardOvertime,
      });
    }

    if (tEnd === null) {
      return out;
    }

    cursor = Math.max(cursor, tEnd);
    currentSiteId = t.cancelled ? (t.fromSiteId ?? currentSiteId) : t.toSiteId;
  }

  if (session.domainStatus !== "TRASLADO") {
    if (resolvedEnd === null) {
      out.push({
        id: workId("work", ++idx),
        kind: "SITE_WORK",
        siteId: currentSiteId,
        startAtMs: cursor,
        endAtMs: null,
        paid: true,
        rateMultiplier: 1,
        countsTowardOvertime: true,
      });
    } else if (resolvedEnd > cursor) {
      out.push({
        id: workId("work", ++idx),
        kind: "SITE_WORK",
        siteId: currentSiteId,
        startAtMs: cursor,
        endAtMs: resolvedEnd,
        paid: true,
        rateMultiplier: 1,
        countsTowardOvertime: true,
      });
    }
  }

  return out;
}

/** Verifica los invariantes estructurales: orden cronológico sin solape y como máximo un tramo abierto al final. */
export function validateWorkSegments(segments: readonly WorkSegment[]): { ok: true } | { ok: false; reason: string } {
  let openCount = 0;
  let prevEnd: number | null = null;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.endAtMs !== null && seg.endAtMs < seg.startAtMs) {
      return { ok: false, reason: `NEGATIVE_SPAN:${seg.id}` };
    }
    if (prevEnd !== null && seg.startAtMs < prevEnd) {
      return { ok: false, reason: `OVERLAP:${seg.id}` };
    }
    if (seg.endAtMs === null) {
      openCount += 1;
      if (openCount > 1 || i !== segments.length - 1) {
        return { ok: false, reason: `MULTIPLE_OR_NON_TRAILING_OPEN:${seg.id}` };
      }
    }
    prevEnd = seg.endAtMs;
  }
  return { ok: true };
}
