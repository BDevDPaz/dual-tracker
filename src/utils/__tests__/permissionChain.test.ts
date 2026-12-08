import { MAX_PERMISSION_PROMPTS } from "../../config/provisional";
import { canPromptPermission } from "../permissionChain";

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
