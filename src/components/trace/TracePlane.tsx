/**
 * Mapa de la jornada en un plano local. No carga teselas, no llama a la red
 * y no envía coordenadas: solo dibuja lo que ya está descifrado en memoria.
 */
import { useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";
import { ArrivalMark } from "../brand";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import type { SpatialFact } from "../../core/contracts";
import { t, useLanguage } from "../../i18n";
import { circleSamples, fitLocalPlane, niceScaleMeters, projectEquirectangular, toScreen, type LatLon } from "../../utils/localPlane";

export interface TraceSiteMark {
  id: number;
  lat: number;
  lon: number;
  radiusM: number;
}

type Props = {
  facts: readonly SpatialFact[];
  sites: readonly TraceSiteMark[];
  gaps: readonly { toMs: number; kind: "retention" | "recording" }[];
  /** Alternativa textual del recorrido (puntos, salidas, distancia). */
  summary?: string;
  height?: number;
};

type Marker = { key: string; x: number; y: number; role: "enter" | "exit" | "transfer" };

function hasCoords(f: SpatialFact): f is SpatialFact & { lat: number; lon: number } {
  return typeof f.lat === "number" && typeof f.lon === "number" && Number.isFinite(f.lat) && Number.isFinite(f.lon);
}

function clampVal(v: number, min: number, max: number): number {
  "worklet";
  return Math.min(max, Math.max(min, v));
}

export function TracePlane({ facts, sites, gaps, summary, height = 280 }: Props) {
  useLanguage();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);

  const scaleVal = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const savedPanX = useSharedValue(0);
  const savedPanY = useSharedValue(0);

  const model = useMemo(() => {
    const crumbs = facts.filter((f): f is SpatialFact & { lat: number; lon: number } => f.type === "BREADCRUMB" && hasCoords(f));
    const marks = facts.filter((f): f is SpatialFact & { lat: number; lon: number } => (f.type === "ENTER" || f.type === "EXIT") && hasCoords(f));
    const samples: LatLon[] = [
      ...crumbs.map((f) => ({ lat: f.lat, lon: f.lon })),
      ...marks.map((f) => ({ lat: f.lat, lon: f.lon })),
      ...sites.flatMap((s) => circleSamples({ lat: s.lat, lon: s.lon }, s.radiusM)),
    ];
    if (!width || !samples.length) return null;
    // El pin sobresale hacia arriba (ICON.md) y la flecha del norte ocupa
    // la esquina. El encuadre deja ese hueco para que el punto no se recorte
    // ni quede debajo de la flecha.
    const fit = fitLocalPlane(samples, width, height, {
      top: 36 + 14 + ICON.md + TOKENS.spacing.xs,
      right: 28 + ICON.md,
      bottom: TOKENS.spacing["2xl"] + ICON.sm,
      left: ICON.md + TOKENS.spacing.xs,
    });
    if (!fit) return null;
    const place = (lat: number, lon: number) => toScreen(projectEquirectangular({ lat, lon }, fit.origin), fit);
    const broken = new Set(gaps.map((g) => g.toMs));
    const segments: string[] = [];
    let current: string[] = [];
    crumbs.forEach((f, i) => {
      if (i > 0 && broken.has(f.timestampMs)) {
        if (current.length > 1) segments.push(current.join(" "));
        current = [];
      }
      const p = place(f.lat, f.lon);
      current.push(`${p.x},${p.y}`);
    });
    if (current.length > 1) segments.push(current.join(" "));
    let lastEnterSite: number | null | undefined;
    const markers: Marker[] = [];
    for (const f of marks) {
      const p = place(f.lat, f.lon);
      if (f.type === "EXIT") {
        markers.push({ key: `x-${f.timestampMs}`, x: p.x, y: p.y, role: "exit" });
      } else {
        const role = lastEnterSite !== undefined && f.siteId !== lastEnterSite ? "transfer" : "enter";
        lastEnterSite = f.siteId ?? null;
        markers.push({ key: `e-${f.timestampMs}-${role}`, x: p.x, y: p.y, role });
      }
    }
    const circles = sites.map((s) => {
      const p = place(s.lat, s.lon);
      return { id: s.id, cx: p.x, cy: p.y, r: Math.max(4, s.radiusM * fit.scale) };
    });
    return { segments, markers, circles, baseScale: fit.scale };
  }, [facts, sites, gaps, width, height]);

  const scaleBar = useMemo(() => {
    if (!model || !width) return null;
    const effectiveScale = model.baseScale * zoom;
    const barM = niceScaleMeters(width, 1 / effectiveScale);
    return { barM, barPx: barM * effectiveScale };
  }, [model, width, zoom]);

  const gesture = useMemo(() => {
    const maxPanX = (s: number) => (width > 0 ? (width * (s - 1)) / 2 + width * 0.25 : 120);
    const maxPanY = (s: number) => (height * (s - 1)) / 2 + height * 0.25;
    const pinch = Gesture.Pinch()
      .onUpdate((e) => {
        const next = clampVal(savedScale.value * (e.scale || 1), 1, 8);
        scaleVal.value = next;
        panX.value = clampVal(panX.value, -maxPanX(next), maxPanX(next));
        panY.value = clampVal(panY.value, -maxPanY(next), maxPanY(next));
      })
      .runOnJS(true)
      .onEnd((e) => {
        const next = Math.min(8, Math.max(1, savedScale.value * (e.scale || 1)));
        savedScale.value = next;
        scaleVal.value = next;
        setZoom(next);
      });
    const drag = Gesture.Pan()
      .onUpdate((e) => {
        const mx = maxPanX(scaleVal.value);
        const my = maxPanY(scaleVal.value);
        panX.value = clampVal(savedPanX.value + e.translationX, -mx, mx);
        panY.value = clampVal(savedPanY.value + e.translationY, -my, my);
      })
      .runOnJS(true)
      .onEnd(() => {
        savedPanX.value = panX.value;
        savedPanY.value = panY.value;
      });
    return Gesture.Simultaneous(pinch, drag);
  }, [width, height, panX, panY, savedPanX, savedPanY, scaleVal, savedScale]);

  const animatedPlane = useAnimatedStyle(() => ({
    transform: [{ translateX: panX.value }, { translateY: panY.value }, { scale: scaleVal.value }],
  }));

  const applyButtonZoom = (next: number) => {
    const clamped = Math.min(8, Math.max(1, next));
    scaleVal.value = clamped;
    savedScale.value = clamped;
    const mx = width > 0 ? (width * (clamped - 1)) / 2 + width * 0.25 : 120;
    const my = (height * (clamped - 1)) / 2 + height * 0.25;
    panX.value = Math.min(mx, Math.max(-mx, panX.value));
    panY.value = Math.min(my, Math.max(-my, panY.value));
    savedPanX.value = panX.value;
    savedPanY.value = panY.value;
    setZoom(clamped);
  };

  const reset = () => {
    scaleVal.value = 1;
    savedScale.value = 1;
    panX.value = 0;
    panY.value = 0;
    savedPanX.value = 0;
    savedPanY.value = 0;
    setZoom(1);
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[styles.frame, { height, backgroundColor: colors.surface, borderColor: colors.border }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.plane, animatedPlane]}>
            {model ? (
              <Svg width={width} height={height}>
                {model.circles.map((c) => (
                  <Circle key={c.id} cx={c.cx} cy={c.cy} r={c.r} fill={colors.statusBg.info} stroke={colors.status.info} strokeWidth={1.5} />
                ))}
                {model.segments.map((points, i) => (
                  <Polyline key={i} points={points} fill="none" stroke={colors.goldText} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
                ))}
                {model.markers
                  .filter((m) => m.role === "exit")
                  .map((m) => (
                    <Circle key={m.key} cx={m.x} cy={m.y} r={6} fill={colors.surface} stroke={colors.status.warning} strokeWidth={2} />
                  ))}
              </Svg>
            ) : null}
            {model
              ? model.markers
                  .filter((m) => m.role !== "exit")
                  .map((m) => (
                    <View key={m.key} style={[styles.mark, { left: m.x - ICON.md / 2, top: m.y - ICON.md }]} pointerEvents="none">
                      <ArrivalMark size={ICON.md} color={m.role === "transfer" ? colors.status.info : colors.goldText} decorative />
                    </View>
                  ))
              : null}
          </Animated.View>
        </GestureDetector>
        <View style={styles.chrome} pointerEvents="none">
          <View style={styles.north} accessibilityLabel={t("trace.north")}>
            <Svg width={28} height={36}>
              <Path d="M14 2 L20 22 L14 18 L8 22 Z" fill={colors.text.primary} />
              <Line x1={14} y1={18} x2={14} y2={34} stroke={colors.text.secondary} strokeWidth={2} />
            </Svg>
            <Text style={[styles.northLetter, { color: colors.text.primary }]}>{t("trace.northLetter")}</Text>
          </View>
          {scaleBar ? (
            <View style={styles.barWrap}>
              <View style={[styles.bar, { width: Math.min(scaleBar.barPx, width * 0.4), backgroundColor: colors.text.primary }]} />
              <Text style={[styles.barLabel, { color: colors.text.secondary }]}>{t("trace.meters", { n: scaleBar.barM })}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Text style={[styles.summary, { color: colors.text.secondary }]}>{summary ?? t("trace.mapLabel")}</Text>
      <View style={styles.zoom}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("trace.zoomIn")}
          accessibilityState={{ disabled: zoom >= 8 }}
          disabled={zoom >= 8}
          onPress={() => applyButtonZoom(zoom * 1.4)}
          style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        >
          <Ionicons name="add" size={ICON.lg} color={zoom >= 8 ? colors.text.muted : colors.text.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("trace.zoomOut")}
          accessibilityState={{ disabled: zoom <= 1 }}
          disabled={zoom <= 1}
          onPress={() => applyButtonZoom(zoom / 1.4)}
          style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        >
          <Ionicons name="remove" size={ICON.lg} color={zoom <= 1 ? colors.text.muted : colors.text.primary} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("trace.zoomReset")} onPress={reset} style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Ionicons name="scan-outline" size={ICON.lg} color={colors.text.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: TOKENS.spacing.md },
  frame: { borderWidth: TOKENS.layout.hairline, borderRadius: TOKENS.radius.lg, overflow: "hidden" },
  plane: { flex: 1 },
  mark: { position: "absolute" },
  chrome: { position: "absolute", top: TOKENS.spacing.sm, right: TOKENS.spacing.sm, left: TOKENS.spacing.sm, bottom: TOKENS.spacing.sm, justifyContent: "space-between" },
  north: { alignSelf: "flex-end", alignItems: "center" },
  northLetter: { ...FONT.caption },
  barWrap: { alignSelf: "flex-start" },
  bar: { height: TOKENS.layout.focusOutline, borderRadius: TOKENS.layout.hairline },
  barLabel: { ...FONT.caption, marginTop: TOKENS.spacing.xxs },
  summary: { ...FONT.caption, marginTop: TOKENS.spacing.sm },
  zoom: { flexDirection: "row", gap: TOKENS.spacing.xs, marginTop: TOKENS.spacing.sm },
  zoomBtn: {
    minWidth: TOKENS.layout.minTouchTarget,
    minHeight: TOKENS.layout.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: TOKENS.radius.md,
    borderWidth: TOKENS.layout.hairline,
  },
});
