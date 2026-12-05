import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { FONT, ICON, TOKENS } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { t, useLanguage } from "../../i18n";
import { haptics, useMotionPreference } from "./motion";
import type { ModalTone } from "./ModalShell";

const THUMB_SIZE = 48;
const TRACK_PADDING = 4;
const TRIGGER_RATIO = 0.78;

interface SlideToConfirmProps {
  label: string;
  tone?: ModalTone;
  busy?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  testID?: string;
}

/**
 * Confirmación por deslizamiento horizontal para acciones críticas o destructivas.
 * Incluye acción accesible ("activate") para TalkBack/VoiceOver.
 */
export function SlideToConfirm({
  label,
  tone = "danger",
  busy = false,
  disabled = false,
  onConfirm,
  testID = "slide-to-confirm",
}: SlideToConfirmProps) {
  useLanguage();
  const { colors } = useTheme();
  const reduceMotion = useMotionPreference();
  const [trackWidth, setTrackWidth] = useState(0);
  const [completed, setCompleted] = useState(false);

  const maxSlide = Math.max(0, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  const maxSlideRef = useRef(maxSlide);
  maxSlideRef.current = maxSlide;

  const busyRef = useRef(busy || disabled || completed);
  busyRef.current = busy || disabled || completed;

  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const translateX = useRef(new Animated.Value(0)).current;

  const trigger = () => {
    setCompleted(true);
    haptics.notify(Haptics.NotificationFeedbackType.Success, reduceMotion);
    onConfirmRef.current();
  };

  const reset = () => {
    setCompleted(false);
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: false,
      bounciness: 4,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !busyRef.current && maxSlideRef.current > 0,
        onMoveShouldSetPanResponder: (_e, g) =>
          !busyRef.current && maxSlideRef.current > 0 && Math.abs(g.dx) > 4,
        onPanResponderMove: (_e, g) => {
          const clamped = Math.max(0, Math.min(maxSlideRef.current, g.dx));
          translateX.setValue(clamped);
        },
        onPanResponderRelease: (_e, g) => {
          const limit = maxSlideRef.current;
          if (limit > 0 && g.dx >= limit * TRIGGER_RATIO) {
            Animated.timing(translateX, {
              toValue: limit,
              duration: 120,
              useNativeDriver: false,
            }).start(() => {
              trigger();
            });
          } else {
            reset();
          }
        },
        onPanResponderTerminate: () => reset(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== trackWidth) setTrackWidth(w);
  };

  const thumbBg =
    tone === "neutral"
      ? colors.primary
      : colors.status[tone];
  const thumbFg =
    tone === "danger"
      ? colors.onDanger
      : tone === "warning"
        ? colors.onWarning
        : tone === "success"
          ? colors.onSuccess
          : tone === "info"
            ? colors.onInfo
            : colors.onPrimary;
  const trackBorder =
    tone === "neutral"
      ? colors.border
      : colors.statusBorderStrong[tone];
  const fillBg =
    tone === "neutral"
      ? colors.statusBgStrong.primary
      : colors.statusBgStrong[tone];
  const textColor =
    tone === "neutral"
      ? colors.goldText
      : colors.statusText[tone];

  const fillWidth = Animated.add(translateX, THUMB_SIZE + TRACK_PADDING);

  return (
    <View
      testID={testID}
      onLayout={onLayout}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t("a11y.slideHint")}
      accessibilityState={{ disabled: busy || disabled, busy }}
      accessibilityActions={[{ name: "activate", label }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "activate" && !busyRef.current) {
          trigger();
        }
      }}
      style={[
        styles.track,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: trackBorder,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            backgroundColor: fillBg,
            width: fillWidth,
          },
        ]}
      />
      <Text pointerEvents="none" numberOfLines={1} style={[styles.label, { color: textColor }]}>
        {label}
      </Text>
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.thumb,
          {
            backgroundColor: thumbBg,
            transform: [{ translateX }],
          },
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={thumbFg} />
        ) : (
          <Ionicons
            name={completed ? "checkmark" : "chevron-forward"}
            size={ICON.lg}
            color={thumbFg}
            accessibilityElementsHidden
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: TOKENS.radius.pill,
    borderWidth: TOKENS.layout.hairline,
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: TOKENS.radius.pill,
  },
  label: {
    ...FONT.buttonSm,
    textAlign: "center",
    paddingHorizontal: THUMB_SIZE + TRACK_PADDING * 3,
  },
  thumb: {
    position: "absolute",
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: TOKENS.radius.round,
    alignItems: "center",
    justifyContent: "center",
  },
});
