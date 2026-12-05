import React from "react";
import { StyleSheet, View } from "react-native";
import { ModalShell, type ModalTone } from "../ui/ModalShell";
import { SlideToConfirm } from "../ui/SlideToConfirm";
import { TOKENS } from "../../constants/theme";
import { t, useLanguage } from "../../i18n";

/**
 * Confirmación destructiva o legal con el mismo cascarón que DeleteSessionModal:
 * ModalShell, sin X duplicada, Cancelar + acción (o deslizamiento en acciones críticas).
 */
interface ConfirmActionModalProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ModalTone;
  busy?: boolean;
  requireSwipe?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmActionModal({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  busy = false,
  requireSwipe = false,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  useLanguage();
  return (
    <ModalShell
      visible={visible}
      title={title}
      description={description}
      tone={tone}
      onClose={onCancel}
      showCloseButton={false}
      primaryAction={
        requireSwipe
          ? undefined
          : {
              label: confirmLabel,
              onPress: onConfirm,
              variant: tone === "danger" ? "danger" : tone === "warning" ? "warning" : tone === "success" ? "success" : "primary",
              loading: busy,
              disabled: busy,
            }
      }
      secondaryAction={{ label: cancelLabel ?? t("common.cancel"), onPress: onCancel }}
    >
      {requireSwipe ? (
        <View style={styles.swipeWrap}>
          <SlideToConfirm label={confirmLabel} tone={tone} busy={busy} onConfirm={onConfirm} />
        </View>
      ) : null}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  swipeWrap: { marginTop: TOKENS.spacing.xs },
});
