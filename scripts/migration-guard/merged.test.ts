import { describe, expect, it } from "vitest";
import { addedSince, changedMerged } from "./merged";

const first = { tag: "0000_first", sql: "CREATE TABLE `a` (`id` integer)" };
const second = { tag: "0001_second", sql: "ALTER TABLE `a` ADD `b` text" };
const third = { tag: "0002_third", sql: "ALTER TABLE `a` ADD `c` text" };

describe("changedMerged", () => {
  it("passes merged migrations left as they were, with new ones after", () => {
    expect(changedMerged([first, second], [first, second, third])).toEqual([]);
  });

  it("catches a merged migration edited", () => {
    const edited = { ...second, sql: "ALTER TABLE `a` ADD `b` integer" };
    expect(changedMerged([first, second], [first, edited])).toEqual([
      { tag: "0001_second", change: "edited" },
    ]);
  });

  it("catches a merged migration removed", () => {
    expect(changedMerged([first, second], [first])).toEqual([
      { tag: "0001_second", change: "removed" },
    ]);
  });
});

describe("addedSince", () => {
  it("lists only the migrations the base branch does not have", () => {
    expect(addedSince([first, second], [first, second, third])).toEqual([
      third,
    ]);
    expect(addedSince([], [first])).toEqual([first]);
  });
});
