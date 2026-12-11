import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./auth";

describe("safeRedirectPath", () => {
  it("allows relative in-app paths", () => {
    expect(safeRedirectPath("/")).toBe("/");
    expect(safeRedirectPath("/reset-password")).toBe("/reset-password");
    expect(safeRedirectPath("/reset-password?x=1")).toBe("/reset-password?x=1");
    expect(safeRedirectPath("/?tab=board")).toBe("/?tab=board");
  });

  it("rejects protocol-relative, backslash, control-character, external, empty, and null paths", () => {
    expect(safeRedirectPath("//evil.com")).toBe("/");
    expect(safeRedirectPath("//evil.example")).toBe("/");
    expect(safeRedirectPath("/\\evil.com")).toBe("/");
    expect(safeRedirectPath("/\t/evil.com")).toBe("/");
    expect(safeRedirectPath("/\n/evil.com")).toBe("/");
    expect(safeRedirectPath("/\r/evil.com")).toBe("/");
    expect(safeRedirectPath("https://evil.com")).toBe("/");
    expect(safeRedirectPath("https://evil.example")).toBe("/");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/");
    expect(safeRedirectPath("")).toBe("/");
    expect(safeRedirectPath(null)).toBe("/");
    expect(safeRedirectPath(undefined)).toBe("/");
  });
});
