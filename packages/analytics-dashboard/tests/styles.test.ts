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
});
