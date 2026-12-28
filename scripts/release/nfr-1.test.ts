import { describe, expect, it } from "vitest";
import { NFR_1_BUDGETS_MS, NFR_1_CONDITIONS, nfr1Failures } from "./nfr-1";

describe("nfr1Failures", () => {
  it("passes a run within both budgets, including one exactly on them", () => {
    expect(
      nfr1Failures({ firstFrameShownMs: 900, framesInViewLoadedMs: 1500 })
    ).toEqual([]);
    expect(nfr1Failures(NFR_1_BUDGETS_MS)).toEqual([]);
  });

  it("names each time over its budget, rounded to the millisecond", () => {
    expect(
      nfr1Failures(
        { firstFrameShownMs: 2000.4, framesInViewLoadedMs: 4000.6 },
        { firstFrameShownMs: 2000, framesInViewLoadedMs: 4000 }
      )
    ).toEqual([
      "First Frame shown: 2000 ms, over the 2000 ms budget",
      "Frames in view loaded: 4001 ms, over the 4000 ms budget",
    ]);
  });

  it("checks each budget on its own", () => {
    expect(
      nfr1Failures(
        { firstFrameShownMs: 100, framesInViewLoadedMs: 4001 },
        { firstFrameShownMs: 2000, framesInViewLoadedMs: 4000 }
      )
    ).toEqual(["Frames in view loaded: 4001 ms, over the 4000 ms budget"]);
  });

  it("judges by the default budgets of ADR 0023", () => {
    expect(NFR_1_BUDGETS_MS).toEqual({
      firstFrameShownMs: 3000,
      framesInViewLoadedMs: 5000,
    });
    expect(
      nfr1Failures({ firstFrameShownMs: 3001, framesInViewLoadedMs: 5000 })
    ).toEqual(["First Frame shown: 3001 ms, over the 3000 ms budget"]);
  });
});

describe("NFR_1_CONDITIONS", () => {
  it("is slow 4G on a CPU four times slower", () => {
    expect(NFR_1_CONDITIONS).toEqual({
      latencyMs: 150,
      downloadBytesPerSecond: 204_800,
      uploadBytesPerSecond: 96_000,
      cpuSlowdown: 4,
    });
  });
});
