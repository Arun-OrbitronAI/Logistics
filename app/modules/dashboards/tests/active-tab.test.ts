import { describe, expect, it } from "vitest";
import { activeTabFrom, withActiveTab } from "../index";

describe("activeTabFrom", () => {
  it("is the Tab ?tab= names", () => {
    expect(activeTabFrom(new URLSearchParams("tab=orders"))).toBe("orders");
  });

  it("is none without ?tab=, or with it empty", () => {
    expect(activeTabFrom(new URLSearchParams())).toBeUndefined();
    expect(activeTabFrom(new URLSearchParams("tab="))).toBeUndefined();
  });
});

describe("withActiveTab", () => {
  it("names the Tab and keeps the other parameters", () => {
    const search = new URLSearchParams("tab=overview&view=compact");

    const next = withActiveTab(search, "orders");

    expect(next.toString()).toBe("tab=orders&view=compact");
    expect(search.get("tab")).toBe("overview");
  });
});
