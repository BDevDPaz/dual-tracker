import React from "react";
import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { TOKENS } from "../../constants/theme";

interface IconBoxProps {
  backgroundColor: string;
  dimension?: "sm" | "md";
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Contenedor cuadrado redondeado (32×32 o 34×34) para iconos de fila/tarjeta. */
export function IconBox({ backgroundColor, dimension = "md", style, children }: IconBoxProps) {
  return (
    <View style={[styles.base, dimension === "sm" ? styles.sm : styles.md, { backgroundColor }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: TOKENS.radius.sm + 2, alignItems: "center", justifyContent: "center" },
  sm: { width: 32, height: 32 },
  md: { width: 34, height: 34 },
});
