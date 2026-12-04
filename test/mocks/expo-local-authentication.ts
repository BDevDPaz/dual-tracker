let state = {
  hasHardware: false,
  isEnrolled: false,
  success: false,
  error: undefined as string | undefined,
};

export function __setMockState(next: Partial<typeof state>): void {
  state = { ...state, ...next };
}

export function __reset(): void {
  state = { hasHardware: false, isEnrolled: false, success: false, error: undefined };
}

export async function hasHardwareAsync(): Promise<boolean> {
  return state.hasHardware;
}

export async function isEnrolledAsync(): Promise<boolean> {
  return state.isEnrolled;
}

export async function authenticateAsync(): Promise<{ success: boolean; error?: string }> {
  if (state.success) return { success: true };
  return { success: false, error: state.error ?? "user_cancel" };
}
