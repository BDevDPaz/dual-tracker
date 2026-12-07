import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ModalShell } from "../ui/ModalShell";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { SlideToConfirm } from "../ui/SlideToConfirm";
import { ICONS } from "../../constants/icons";
import { TOKENS } from "../../constants/theme";
import { t, useLanguage } from "../../i18n";

/**
 * DeleteSessionModal — borrado lógico (isDeleted) protegido:
 * si hay PIN de administrador bloqueado exige desbloqueo previo (PIN o biometría),
 * y confirma con SlideToConfirm.
 */
interface DeleteSessionModalProps {
  visible: boolean;
  busy?: boolean;
  adminLocked?: boolean;
  biometricEnabled?: boolean;
  onUnlockPin?: (pin: string) => Promise<boolean>;
  onUnlockBiometric?: () => Promise<boolean>;
  onCancel: () => void;
  onConfirm: () => void;
  /** HH-7: aviso si la jornada está en un periodo con expediente sellado. No bloquea. */
  sealedWarning?: string;
}

export function DeleteSessionModal({
  visible,
  busy = false,
  adminLocked = false,
  biometricEnabled = false,
  onUnlockPin,
  onUnlockBiometric,
  onCancel,
  onConfirm,
  sealedWarning,
}: DeleteSessionModalProps) {
  useLanguage();
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPin("");
      setPinError(null);
      setUnlocking(false);
    }
  }, [visible]);

  const handlePinUnlock = async () => {
    if (!onUnlockPin || !pin.trim() || unlocking) return;
    setUnlocking(true);
    setPinError(null);
    try {
      const ok = await onUnlockPin(pin);
      if (ok) {
        setPin("");
        setPinError(null);
      } else {
        setPinError(t("settings.pinIncorrect"));
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (!onUnlockBiometric || unlocking) return;
    setUnlocking(true);
    try {
      await onUnlockBiometric();
    } finally {
      setUnlocking(false);
    }
  };

  const baseDesc = sealedWarning ? `${t("modals.deleteBody")}\n\n${sealedWarning}` : t("modals.deleteBody");
  const description = adminLocked ? `${baseDesc}\n\n${t("modals.deletePinRequired")}` : baseDesc;

  return (
    <ModalShell
      visible={visible}
      title={t("modals.deleteTitle")}
      description={description}
      tone="danger"
      icon={ICONS.actions.delete}
      onClose={onCancel}
      showCloseButton={false}
      primaryAction={
        adminLocked
          ? {
              label: t("settings.unlock"),
              onPress: () => void handlePinUnlock(),
              variant: "primary",
              loading: unlocking,
              disabled: unlocking || pin.trim().length < 4,
            }
          : undefined
      }
      secondaryAction={{ label: t("common.cancel"), onPress: onCancel, disabled: busy || unlocking }}
    >
      {adminLocked ? (
        <View style={styles.unlockBox}>
          {biometricEnabled && onUnlockBiometric ? (
            <Button
              label={t("settings.biometricUnlock")}
              variant="secondary"
              size="sm"
              iconName="finger-print-outline"
              disabled={unlocking}
              onPress={() => void handleBiometricUnlock()}
              testID="delete-biometric-unlock"
            />
          ) : null}
          <Input
            label={t("settings.adminPin")}
            value={pin}
            onChangeText={(next) => {
              setPin(next);
              if (pinError) setPinError(null);
            }}
            error={pinError ?? undefined}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            testID="delete-admin-pin"
            onSubmitEditing={() => void handlePinUnlock()}
          />
        </View>
      ) : (
        <View style={styles.swipeWrap}>
          <SlideToConfirm label={t("common.delete")} tone="danger" busy={busy} onConfirm={onConfirm} />
        </View>
      )}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  unlockBox: { gap: TOKENS.spacing.sm, marginTop: TOKENS.spacing.xs },
  swipeWrap: { marginTop: TOKENS.spacing.xs },
});
