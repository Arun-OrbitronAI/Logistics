// IDs are internal to the package, so tested from their own file.
import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "../src/ids";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("new IDs", () => {
  it("come from crypto.randomUUID where it exists", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "a-uuid" });

    expect(newId()).toBe("a-uuid");
  });

  it("are made from the time, a count and chance without it", () => {
    vi.stubGlobal("crypto", {});
    vi.spyOn(Date, "now").mockReturnValue(36);
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    const first = newId();
    const second = newId();

    expect(first).toMatch(/^10-[0-9a-z]+-i$/);
    expect(second).not.toBe(first);
    expect(Number.parseInt(second.split("-")[1], 36)).toBe(
      Number.parseInt(first.split("-")[1], 36) + 1
    );
    vi.restoreAllMocks();
  });

  it("are made without crypto at all", () => {
    vi.stubGlobal("crypto", undefined);

    expect(newId()).toMatch(/^[0-9a-z]+-[0-9a-z]+-[0-9a-z]+$/);
  });
});
