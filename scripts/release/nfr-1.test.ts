import { describe, expect, it } from "vitest";
import { NFR_1_BUDGETS_MS, NFR_1_CONDITIONS, nfr1Failures } from "./nfr-1";

describe("nfr1Failures", () => {
  it("passes a run within both budgets, including one exactly on them", () => {
    expect(
      nfr1Failures({ dashboardShownMs: 900, widgetsLoadedMs: 1500 })
    ).toEqual([]);
    expect(nfr1Failures(NFR_1_BUDGETS_MS)).toEqual([]);
  });

  it("names each time over its budget, rounded to the millisecond", () => {
    expect(
      nfr1Failures(
        { dashboardShownMs: 2000.4, widgetsLoadedMs: 4000.6 },
        { dashboardShownMs: 2000, widgetsLoadedMs: 4000 }
      )
    ).toEqual([
      "Dashboard shown: 2000 ms, over the 2000 ms budget",
      "Widgets in view loaded: 4001 ms, over the 4000 ms budget",
    ]);
  });

  it("checks each budget on its own", () => {
    expect(
      nfr1Failures(
        { dashboardShownMs: 100, widgetsLoadedMs: 4001 },
        { dashboardShownMs: 2000, widgetsLoadedMs: 4000 }
      )
    ).toEqual(["Widgets in view loaded: 4001 ms, over the 4000 ms budget"]);
  });

  it("judges by the default budgets of ADR 0023", () => {
    expect(NFR_1_BUDGETS_MS).toEqual({
      dashboardShownMs: 3000,
      widgetsLoadedMs: 5000,
    });
    expect(
      nfr1Failures({ dashboardShownMs: 3001, widgetsLoadedMs: 5000 })
    ).toEqual(["Dashboard shown: 3001 ms, over the 3000 ms budget"]);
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
