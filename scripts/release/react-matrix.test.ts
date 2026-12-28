import { describe, expect, it } from "vitest";
import { reactMatrix } from "./react-matrix";

describe("reactMatrix", () => {
  it("tests the newest 19.2 patch and the newest stable 19.x", () => {
    expect(
      reactMatrix([
        "18.3.1",
        "19.1.0",
        "19.2.0",
        "19.2.10",
        "19.2.9",
        "19.3.0",
        "19.10.0",
        "19.3.1",
      ])
    ).toEqual(["19.2.10", "19.10.0"]);
  });

  it("never picks a prerelease or a later major", () => {
    expect(
      reactMatrix([
        "19.2.1",
        "19.2.2-canary-abc",
        "19.3.0",
        "19.4.0-rc.1",
        "20.0.0",
        "0.0.0-experimental-1",
      ])
    ).toEqual(["19.2.1", "19.3.0"]);
  });

  it("tests one version when the newest 19.x is a 19.2 patch", () => {
    expect(reactMatrix(["19.1.1", "19.2.0", "19.2.3"])).toEqual(["19.2.3"]);
  });

  it("orders versions by number, not as text", () => {
    expect(reactMatrix(["19.2.10", "19.2.2", "19.9.0", "19.11.0"])).toEqual([
      "19.2.10",
      "19.11.0",
    ]);
  });

  it("refuses a registry with no 19.2 release", () => {
    expect(() => reactMatrix(["19.1.0", "19.3.0"])).toThrow(
      "No React 19.2 release is published."
    );
  });

  it("ignores a version with more than three parts or a prefix", () => {
    expect(reactMatrix(["19.2.1", "v19.9.0", "19.9.0.1", "19.3.0x"])).toEqual([
      "19.2.1",
    ]);
  });
});
