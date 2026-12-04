/** Una petición que termina en "unknown" no bloquea la tarjeta siguiente. */
import { MAX_PERMISSION_PROMPTS } from "../../config/provisional";
import { canPromptPermission, permissionCardEnabled } from "../permissionChain";

describe("permissionCardEnabled", () => {
  test("la primera tarjeta se habilita y busy apaga todas", () => {
    expect(permissionCardEnabled(null, false, false)).toBe(true);
    expect(permissionCardEnabled(null, false, true)).toBe(false);
    expect(permissionCardEnabled("granted", true, true)).toBe(false);
  });

  test("denied o granted abren la siguiente; unknown solo si ya se intentó", () => {
    expect(permissionCardEnabled("granted", false, false)).toBe(true);
    expect(permissionCardEnabled("denied", false, false)).toBe(true);
    expect(permissionCardEnabled("blocked", false, false)).toBe(true);
    expect(permissionCardEnabled("unknown", false, false)).toBe(false);
    expect(permissionCardEnabled("unknown", true, false)).toBe(true);
  });
});

describe("canPromptPermission (DT-01)", () => {
  test("bloquea el diálogo al alcanzar MAX_PERMISSION_PROMPTS o si está granted/blocked", () => {
    expect(canPromptPermission("locationForeground", "unknown", undefined)).toBe(true);
    expect(canPromptPermission("locationForeground", "denied", { locationForeground: MAX_PERMISSION_PROMPTS - 1 })).toBe(true);
    expect(canPromptPermission("locationForeground", "denied", { locationForeground: MAX_PERMISSION_PROMPTS })).toBe(false);
    expect(canPromptPermission("notifications", "denied", { locationForeground: MAX_PERMISSION_PROMPTS })).toBe(true);
    expect(canPromptPermission("locationForeground", "blocked", { locationForeground: 0 })).toBe(false);
    expect(canPromptPermission("locationForeground", "granted", { locationForeground: 0 })).toBe(false);
  });
});
