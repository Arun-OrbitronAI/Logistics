import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Dashboard,
  defineWidget,
  type Widget,
  type WidgetDefinition,
} from "@arun-orbitronai/analytics-dashboard";
import { documentWith } from "./stubs";

afterEach(cleanup);

function definition(
  overrides: Partial<WidgetDefinition<number>> = {}
): WidgetDefinition<number> {
  return {
    id: "revenue",
    meta: { title: "Revenue", description: "Revenue this month" },
    defaultSize: { columns: 2, rows: 1 },
    dataFetcher: async () => 1,
    loadComponent: async () => () => null,
    ...overrides,
  };
}

describe("defineWidget", () => {
  it.each(["revenue", "monthly-revenue", "a", "9", "q3-2026-revenue"])(
    "accepts the ID %j",
    (id) => {
      expect(defineWidget(definition({ id })).id).toBe(id);
    }
  );

  it.each(["Revenue", "a--b", "-a", "a-", "a b", "", "revenue!", "ré"])(
    "throws on the ID %j",
    (id) => {
      expect(() => defineWidget(definition({ id }))).toThrow(
        `Widget ID "${id}" must be lowercase letters, digits and single hyphens.`
      );
    }
  );

  it.each([4999, 0, -5000, Number.NaN])(
    "throws on a polling interval of %d ms",
    (pollingIntervalMs) => {
      expect(() => defineWidget(definition({ pollingIntervalMs }))).toThrow(
        `Widget "revenue" polls every ${pollingIntervalMs} ms: the least is 5000.`
      );
    }
  );

  it.each([2_147_483_648, Number.POSITIVE_INFINITY])(
    "throws on a polling interval of %d ms, longer than a timer can wait",
    (pollingIntervalMs) => {
      expect(() => defineWidget(definition({ pollingIntervalMs }))).toThrow(
        `Widget "revenue" polls every ${pollingIntervalMs} ms: the most is 2147483647.`
      );
    }
  );

  it.each([5000, 60_000, 2_147_483_647])(
    "accepts a polling interval of %d ms",
    (pollingIntervalMs) => {
      expect(() =>
        defineWidget(definition({ pollingIntervalMs }))
      ).not.toThrow();
    }
  );

  it("returns an opaque Widget that shows only its ID", () => {
    const widget = defineWidget(definition());

    expect(Object.keys(widget)).toEqual(["id"]);
    expect(Object.isFrozen(widget)).toBe(true);
  });
});

describe("registering Widgets with a Dashboard", () => {
  function renderWith(widgets: Widget[]) {
    return () =>
      render(<Dashboard widgets={widgets} document={documentWith()} />);
  }

  it("throws on two Widgets with one ID", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const widgets = [defineWidget(definition()), defineWidget(definition())];

    expect(renderWith(widgets)).toThrow('Two Widgets have the ID "revenue".');
  });

  it("throws on a Widget defineWidget did not make", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const forged = Object.freeze({ id: "revenue" }) as unknown as Widget;

    expect(renderWith([forged])).toThrow(
      "Register each Widget with defineWidget."
    );
  });

  it("accepts Widgets with different IDs", () => {
    const widgets = [
      defineWidget(definition({ id: "revenue" })),
      defineWidget(definition({ id: "orders" })),
    ];

    expect(renderWith(widgets)).not.toThrow();
  });
});
