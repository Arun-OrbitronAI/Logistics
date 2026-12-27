// @vitest-environment node
// The token contrast check (spec #26, Build checks): the light and dark
// defaults meet WCAG AA, 4.5:1 for text and 3:1 for a focus ring or a chart
// series against the surfaces they sit on.
import { describe, expect, it } from "vitest";
import { declarations, source } from "./css";
import { contrast } from "./oklch";

const TEXT: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["accent-foreground", "accent"],
  ["destructive", "background"],
  ["destructive", "card"],
];

const GRAPHICS: [string, string][] = [
  ["ring", "background"],
  ["ring", "card"],
  ...[1, 2, 3, 4, 5].flatMap((n): [string, string][] => [
    [`chart-${n}`, "background"],
    [`chart-${n}`, "card"],
  ]),
];

const styles = source("styles.css");
const light = declarations(styles, ":where(:root)");
const themes = {
  light,
  dark: new Map([...light, ...declarations(styles, ":where(.dark)")]),
};

describe.each(Object.entries(themes))("the %s defaults", (_, tokens) => {
  const color = (name: string) => {
    const value = tokens.get(`--ad-${name}`);
    if (value === undefined) throw new Error(`No default for --ad-${name}`);
    return value;
  };

  it.each(TEXT)("put %s text on %s at 4.5:1 or more", (fore, back) => {
    expect(contrast(color(fore), color(back))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHICS)("draw %s on %s at 3:1 or more", (fore, back) => {
    expect(contrast(color(fore), color(back))).toBeGreaterThanOrEqual(3);
  });
});

describe("contrast", () => {
  it("is 21:1 for black on white and 1:1 for a colour on itself", () => {
    expect(contrast("oklch(0 0 0)", "oklch(1 0 0)")).toBeCloseTo(21, 2);
    expect(contrast("oklch(100% 0 0)", "oklch(0 0 0)")).toBeCloseTo(21, 2);
    expect(contrast("oklch(0.6 0.1 30)", "oklch(0.6 0.1 30)")).toBe(1);
  });

  it("matches sRGB for a saturated colour", () => {
    // oklch(0.628 0.2577 29.23) is #ff0000, 4:1 on white.
    expect(contrast("oklch(0.628 0.2577 29.23)", "oklch(1 0 0)")).toBeCloseTo(
      4,
      1
    );
  });

  it("refuses a colour it cannot read", () => {
    expect(() => contrast("oklch(1 0 0 / 10%)", "oklch(1 0 0)")).toThrow();
  });
});
