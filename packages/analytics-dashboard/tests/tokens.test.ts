// @vitest-environment node
// The five-check token drift test (spec #26, Build checks; ADR 0011): the
// public `--ad-*` list, its light and dark defaults, their specificity, the
// opt-in shadcn.css mapping and the utilities stay one set of names.
import { beforeAll, describe, expect, it } from "vitest";
import {
  COLOR_TOKENS,
  compiledStyles,
  declarations,
  PUBLIC_TOKENS,
  source,
  sourceFiles,
} from "./css";

const styles = source("styles.css");
const sorted = (names: Iterable<string>) => [...names].sort();

let compiled = "";
beforeAll(() => {
  compiled = compiledStyles();
}, 30_000);

describe("the --ad-* tokens", () => {
  it("1. have a light default for every public token, and no other", () => {
    expect(sorted(declarations(styles, ":where(:root)").keys())).toEqual(
      sorted(PUBLIC_TOKENS)
    );
  });

  it("2. have a dark default for every colour token, and no other", () => {
    expect(sorted(declarations(styles, ":where(.dark)").keys())).toEqual(
      sorted(COLOR_TOKENS)
    );
  });

  it("3. are declared only at zero specificity, in the theme layer", () => {
    const theme = compiled.match(/@layer theme\{((?:[^{}]*\{[^{}]*\})*)\}/);
    const defaults = [":where(:root)", ":where(.dark)"].flatMap((selector) => [
      ...declarations(theme?.[1] ?? "", selector).keys(),
    ]);
    const everywhere = [...compiled.matchAll(/(--ad-[\w-]+):/g)];

    expect(sorted(new Set(defaults))).toEqual(sorted(PUBLIC_TOKENS));
    expect(everywhere).toHaveLength(defaults.length);
  });

  it("4. are each mapped by shadcn.css to shadcn's variable of the same name", () => {
    const shadcn = source("shadcn.css");
    const colors = declarations(shadcn, ":root, .dark");
    const mapping = new Map([...colors, ...declarations(shadcn, ":root")]);

    // Only a colour is re-read on `.dark`, as only a colour has a dark default.
    expect(sorted(colors.keys())).toEqual(sorted(COLOR_TOKENS));
    expect(sorted(mapping.keys())).toEqual(sorted(PUBLIC_TOKENS));
    for (const [token, value] of mapping) {
      expect(value).toMatch(
        new RegExp(`^var\\(${token.replace("--ad-", "--")}[,)]`)
      );
    }
  });

  it("5. back every colour utility, and are the only --ad-* the package reads", () => {
    const utilities = declarations(styles, "@theme inline");
    const read = [
      ...sourceFiles()
        .map(source)
        .join("\n")
        .matchAll(/var\((--ad-[\w-]+)/g),
    ].map(([, name]) => name);

    for (const token of COLOR_TOKENS) {
      expect(utilities.get(token.replace("--ad-", "--color-ad-"))).toBe(
        `var(${token})`
      );
    }
    expect(read.filter((name) => !PUBLIC_TOKENS.includes(name))).toEqual([]);
  });
});
