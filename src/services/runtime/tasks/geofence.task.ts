/**
 * Tarea GEOFENCE (Propuesta Técnica §7.2) — Enter/Exit nativo del sitio activo.
 * Solo emite hechos espaciales vía GeofenceRuntimeService (portado del
 * GEOFENCE_TASK de LocationManager.ts del código heredado).
 */
import type * as Location from "expo-location";
import type { TaskManagerTaskBody } from "expo-task-manager";
import { serializeError } from "../../../utils/serializeError";
import { observeClock } from "../../evidence/clockSample";
import { LoggingService } from "../../persistence/LoggingService";
import { appendGeofenceDiag } from "../monitoring/geofenceDiag";
import { GeofenceRuntimeService } from "../monitoring/GeofenceRuntimeService";
import { noteBootResume } from "../recovery/bootResume";
import { touchHeartbeat } from "../health/heartbeat";
import { touchServiceHealth } from "../health/serviceHealth";
import { reviewAbandonedSession } from "../recovery/orphanSession";

interface GeofenceTaskData {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
}

export async function runGeofenceTask(body: TaskManagerTaskBody<GeofenceTaskData>): Promise<void> {
  if (body.error) {
    LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "evento de geocerca ignorado: error de tarea", body.error.message);
    await appendGeofenceDiag({ kind: "ERROR", region: null, siteId: null, accuracyM: null, accepted: false, reason: "TASK_ERROR" });
    return;
  }
  const data = body.data;
  if (!data?.region?.identifier) {
    await appendGeofenceDiag({ kind: "ERROR", region: null, siteId: null, accuracyM: null, accepted: false, reason: "NO_REGION" });
    return;
  }
  try {
    await observeClock("GEOFENCE").catch(() => {});
    await reviewAbandonedSession().catch(() => {});
    await noteBootResume("geofence", { recover: true });
    await touchHeartbeat();
    await touchServiceHealth("geofence");
    await GeofenceRuntimeService.handleGeofenceEvent(data.eventType, data.region);
  } catch (error) {
    LoggingService.log("ROJO", "ERROR_CRITICO", "ERROR", "fallo en tarea de geocerca", serializeError(error));
    // Hito 5 (G-6): el SO no reentrega el evento. El fallo queda también en el
    // diagnóstico de Salud, con la región que lo causó (TASK_ERROR sin región
    // = error que trae el propio SO; con región = fallo al procesarlo).
    await appendGeofenceDiag({ kind: "ERROR", region: data.region.identifier, siteId: null, accuracyM: null, accepted: false, reason: "TASK_ERROR" });
  }
}
