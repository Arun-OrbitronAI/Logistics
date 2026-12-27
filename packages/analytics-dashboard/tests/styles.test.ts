// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { compiledStyles } from "./css";

let css = "";
beforeAll(() => {
  css = compiledStyles();
}, 30_000);

describe("styles.css", () => {
  it("resets the pseudo-elements inside the framework root", () => {
    expect(css).toContain(":where(.ad-root,.ad-root *):before");
    expect(css).toContain(":where(.ad-root,.ad-root *):after");
  });

  it("lays out 1 column, then 2, 3 and 4 as the container widens", () => {
    expect(css).toContain(".ad-layout{grid-template-columns:minmax(0,1fr);");
    const steps = [
      ...css.matchAll(
        /@container \(min-width:(\d+)rem\)\{\.ad-layout\{grid-template-columns:repeat\((\d),/g
      ),
    ].map(([, width, columns]) => [Number(width), Number(columns)]);

    expect(steps).toEqual([
      [36, 2],
      [54, 3],
      [72, 4],
    ]);
  });
});
