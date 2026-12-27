// A migration on the base branch may already have run on real data, so it is
// never edited or removed: a change to the schema is a new migration
// (CODING_STANDARDS.md, "Change the schema with a migration and the seed").
import type { Migration } from "./data-loss";

export type MergedChange = { tag: string; change: "edited" | "removed" };

/** Each migration on the base branch that this branch edited or removed. */
export function changedMerged(
  onBase: Migration[],
  current: Migration[]
): MergedChange[] {
  return onBase.flatMap((old): MergedChange[] => {
    const now = current.find((m) => m.tag === old.tag);
    if (!now) return [{ tag: old.tag, change: "removed" }];
    return now.sql === old.sql ? [] : [{ tag: old.tag, change: "edited" }];
  });
}

/** The migrations in `current` the base branch does not have yet. */
export function addedSince(
  onBase: Migration[],
  current: Migration[]
): Migration[] {
  const tags = new Set(onBase.map((m) => m.tag));
  return current.filter((m) => !tags.has(m.tag));
}
