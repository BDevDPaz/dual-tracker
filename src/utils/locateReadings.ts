import * as Location from "expo-location";

export type LocateFailureReason = "timeout" | "permission" | "unavailable";

export type LocateReadingsResult =
  | { ok: true; readings: { lat: number; lon: number }[] }
  | { ok: false; reason: LocateFailureReason };

async function positionWithTimeout(timeoutMs: number): Promise<Location.LocationObject> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("GPS_TIMEOUT")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/** Dos lecturas seguidas con timeout y causa de fallo diferenciada. */
export async function readTwoPositionsDetailed(timeoutMs = 15_000): Promise<LocateReadingsResult> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== "granted") return { ok: false, reason: "permission" };
    const readings: { lat: number; lon: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const loc = await positionWithTimeout(timeoutMs);
      readings.push({ lat: loc.coords.latitude, lon: loc.coords.longitude });
    }
    return { ok: true, readings };
  } catch (err) {
    if (err instanceof Error && err.message === "GPS_TIMEOUT") {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "unavailable" };
  }
}

/** Dos lecturas seguidas para SITE_LOCATE. Null si el GPS no responde. */
export async function readTwoPositions(): Promise<{ lat: number; lon: number }[] | null> {
  const res = await readTwoPositionsDetailed();
  return res.ok ? res.readings : null;
}
