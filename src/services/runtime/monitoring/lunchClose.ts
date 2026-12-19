/**
 * N08. Si nadie contesta la pregunta del almuerzo en 15 min, se cierra
 * sin descontar. La hora de fin sigue siendo la primera salida.
 */
import { SessionEngineService } from "../../domain/SessionEngineService";
import { TimeAuthorityService } from "../../evidence/TimeAuthorityService";
import { PersistenceService } from "../../persistence/PersistenceService";
import { KV_KEYS } from "../../persistence/schema";

interface LunchCloseMark {
  sessionId: number;
  deadlineMs: number;
}

export async function runPendingLunchClose(): Promise<boolean> {
  const mark = await PersistenceService.getKv<LunchCloseMark>(KV_KEYS.LUNCH_CLOSE);
  if (!mark) return false;
  if (TimeAuthorityService.now() < mark.deadlineMs) return false;
  const session = await PersistenceService.getOpenSession();
  await PersistenceService.deleteKv(KV_KEYS.LUNCH_CLOSE).catch(() => {});
  if (!session || session.id !== mark.sessionId) return false;
  const mode = session.domainStatus === "SALIDA" ? "EXIT_CONFIRMED" : "MANUAL";
  const closed = await SessionEngineService.dispatch({ type: "CLOSE_DAY", mode, lunchDeductedMinutes: 0 }, "WATCHDOG");
  return closed.ok;
}
