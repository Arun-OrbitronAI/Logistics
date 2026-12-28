/**
 * The Move menu's moves (GLOSSARY.md): where *earlier*, *later*, *first* and
 * *last* put a Movable, and where it then is among those shown. Pure, so
 * the menus for Placements and for Tabs share it.
 */

/** A move within the list that holds the Movable. */
export type Step = "earlier" | "later" | "first" | "last";

export const STEPS: readonly Step[] = ["earlier", "later", "first", "last"];

export const STEP_LABELS: Record<Step, string> = {
  earlier: "Move earlier",
  later: "Move later",
  first: "Move first",
  last: "Move last",
};

/**
 * A Movable's list: every id in it, `ids`, and those the User sees, `shown`. A
 * hidden Movable (a Placement of a Widget the User may not see) keeps its place.
 */
export type MovableList = { ids: readonly string[]; shown: readonly string[] };

/**
 * The index in `ids` to move a Movable to, for a step among those shown; or
 * `null` when the step goes nowhere. The Movable is one of those shown.
 */
export function stepTarget(
  { ids, shown }: MovableList,
  id: string,
  step: Step
): number | null {
  const at = shown.indexOf(id);
  if (step === "earlier" || step === "first") {
    if (at === 0) return null;
    return step === "first" ? 0 : ids.indexOf(shown[at - 1]);
  }
  if (at === shown.length - 1) return null;
  return step === "last" ? ids.length : ids.indexOf(shown[at + 1]);
}

/** Where a step leaves the Movable among those shown, counted from 0. */
export function stepIndex(
  shown: readonly string[],
  id: string,
  step: Step
): number {
  const at = shown.indexOf(id);
  if (step === "first") return 0;
  if (step === "last") return shown.length - 1;
  return step === "earlier" ? at - 1 : at + 1;
}

/**
 * The index in `ids` to move a Movable to, so that it lands at `toShown` among
 * those shown; or `null` when it is there already. A drag drops a Movable among
 * those shown, and a hidden Movable keeps its place, as with a step. The index
 * is the one `movePlacement` and `moveTab` take: counted in the list with
 * the Movable still in it, which they leave it out of first.
 */
export function dropTarget(
  { ids, shown }: MovableList,
  id: string,
  toShown: number
): number | null {
  if (shown.indexOf(id) === toShown) return null;
  return ids.indexOf(shown[toShown]);
}
