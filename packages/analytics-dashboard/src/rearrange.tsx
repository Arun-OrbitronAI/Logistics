import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import {
  copyPlacement,
  type DashboardDocument,
  movePlacement,
  moveTab,
  type Placement,
  showTab,
  type Tab,
} from "./document";
import type { Movable, Drop } from "./drag";
import { newId } from "./ids";
import { ChoiceMenu, type MenuChoice } from "./move-menu";
import {
  dropTarget,
  type MovableList,
  STEP_LABELS,
  STEPS,
  stepIndex,
  stepTarget,
} from "./moves";

type Change = (document: DashboardDocument) => DashboardDocument;

/**
 * What a move needs from the Dashboard: a way to make an edit, `moved`,
 * which announces it and gives focus back, and `say`, which only announces
 * (`useMoveFeedback`).
 */
export type MoveActions = {
  edit: (change: Change) => void;
  moved: (text: string, focusKey: string) => void;
  say: (text: string) => void;
};

const positionOf = (index: number, count: number) =>
  `position ${index + 1} of ${count}`;

/** What a move within a Placement's own Tab, by step or by drag, says. */
const placementMoved = (title: string, index: number, count: number) =>
  `Moved ${title} to ${positionOf(index, count)}.`;

/** What a Tab's move along the tab bar, by step or by drag, says. */
const tabMoved = (name: string, index: number, count: number) =>
  `Moved the Tab ${name} to ${positionOf(index, count)}.`;

/** Moves a Placement to `toIndex` on its own Tab. */
const withinTab =
  (tab: Tab, placementId: string, toIndex: number): Change =>
  (current) =>
    movePlacement(current, { placementId, toTabId: tab.id, toIndex });

/**
 * After each move, gives focus to the moved Movable and says what happened in a
 * live region. A Movable is found by its `data-focus-key`; when it is not shown
 * (the Product kept another Tab shown), focus goes to the shown Tab's heading.
 */
export function useMoveFeedback(heading: RefObject<HTMLHeadingElement | null>) {
  // Counted, so the same words said twice still re-render, move focus and
  // are said again.
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const pending = useRef<string | null>(null);
  useLayoutEffect(() => {
    const key = pending.current;
    if (key === null) return;
    pending.current = null;
    // The heading is mounted before any control is, in the Dashboard's root.
    const shown = heading.current as HTMLHeadingElement;
    const root = shown.parentElement as HTMLElement;
    const moved = [
      ...root.querySelectorAll<HTMLElement>("[data-focus-key]"),
    ].find((element) => element.dataset.focusKey === key);
    (moved ?? shown).focus();
  });
  const say = (text: string) => {
    // Stryker disable next-line ArithmeticOperator: any new count is a new key
    setAnnouncement((last) => ({ text, count: (last?.count ?? 0) + 1 }));
  };
  return {
    announcement,
    /** Says `text`, and gives focus to the Movable named `focusKey`. */
    moved(text: string, focusKey: string) {
      pending.current = focusKey;
      say(text);
    },
    /** Says `text`, and leaves focus where it is. */
    say,
  };
}

/** What the last move said, and how many moves have been said. */
export type Announcement = { text: string; count: number };

/**
 * The live region that says what each move did. A bare polite region, not a
 * `status`: the save status is the Dashboard's status. Each announcement is a
 * new node, so words the same as the last are said again.
 */
export function MoveAnnouncer({
  announcement,
}: {
  announcement: Announcement | null;
}) {
  return (
    <p aria-live="polite" aria-atomic="true" className="ad:sr-only">
      {announcement && (
        <span key={announcement.count}>{announcement.text}</span>
      )}
    </p>
  );
}

/** The focus key of a Tab's button on the tab bar. */
export const tabFocusKey = (tabId: string) => `tab:${tabId}`;

/** A Placement, where it is, and what the User sees of its Tab. */
type PlacementAt = {
  actions: MoveActions;
  document: DashboardDocument;
  tab: Tab;
  placement: Placement;
  title: string;
  /** The ids of the Placements shown on the Tab, in order. */
  shown: readonly string[];
};

const moveKey = (placementId: string) => `move:${placementId}`;
const copyKey = (placementId: string) => `copy:${placementId}`;

/**
 * *Move earlier*, *later*, *first* and *last* for the Movable `id` in `list`.
 * `move` gets the index in `ids` to move it to, and where it then is among
 * those shown; a step that goes nowhere is disabled, so is never chosen.
 */
function stepChoices(
  list: MovableList,
  id: string,
  move: (toIndex: number, shownIndex: number) => void
): MenuChoice[] {
  return STEPS.map((step) => {
    const toIndex = stepTarget(list, id, step);
    return {
      key: step,
      label: STEP_LABELS[step],
      disabled: toIndex === null,
      onSelect: () => move(toIndex as number, stepIndex(list.shown, id, step)),
    };
  });
}

/** The steps within the Placement's Tab. */
function placementStepChoices(at: PlacementAt): MenuChoice[] {
  const { actions, tab, placement, title, shown } = at;
  const list = { ids: tab.placements.map(({ id }) => id), shown };
  return stepChoices(list, placement.id, (toIndex, index) => {
    actions.edit(withinTab(tab, placement.id, toIndex));
    actions.moved(
      placementMoved(title, index, shown.length),
      moveKey(placement.id)
    );
  });
}

/** The Tabs other than the Placement's. */
const otherTabs = ({ document, tab }: PlacementAt) =>
  document.tabs.filter(({ id }) => id !== tab.id);

/** *Move to* each other Tab: to its end, which is then shown. */
function toTabChoices(at: PlacementAt): MenuChoice[] {
  const { actions, placement, title } = at;
  return otherTabs(at).map((other) => ({
    key: other.id,
    label: `Move to ${other.name}`,
    onSelect() {
      actions.edit((current) =>
        showTab(
          movePlacement(current, {
            placementId: placement.id,
            toTabId: other.id,
            toIndex: other.placements.length,
          }),
          other.id
        )
      );
      actions.moved(
        `Moved ${title} to the Tab ${other.name}.`,
        moveKey(placement.id)
      );
    },
  }));
}

/** *Copy to* each other Tab: a new Placement of the same Widget, at its end. */
function copyChoices(at: PlacementAt): MenuChoice[] {
  const { actions, placement, title } = at;
  return otherTabs(at).map((other) => ({
    key: other.id,
    label: `Copy to ${other.name}`,
    onSelect() {
      const copyId = newId();
      actions.edit((current) =>
        copyPlacement(current, {
          placementId: placement.id,
          toTabId: other.id,
          copyId,
        })
      );
      actions.moved(
        `Copied ${title} to the Tab ${other.name}.`,
        copyKey(placement.id)
      );
    },
  }));
}

/**
 * A Placement's Move menu (GLOSSARY.md) and *Copy to tab*: the way to
 * rearrange without dragging. Each is an edit; focus returns to the moved
 * Placement and a live region announces the move. A Placement moved to
 * another Tab is followed there, so focus can return to it. *Copy to tab*
 * shows only when there is another Tab.
 */
export function PlacementMenus(at: PlacementAt) {
  const { placement, title } = at;
  const copies = copyChoices(at);
  return (
    <>
      <ChoiceMenu
        text="Move"
        label={`Move ${title}`}
        focusKey={moveKey(placement.id)}
        choices={[...placementStepChoices(at), ...toTabChoices(at)]}
      />
      {copies.length > 0 && (
        <ChoiceMenu
          text="Copy to tab"
          label={`Copy to tab: ${title}`}
          focusKey={copyKey(placement.id)}
          choices={copies}
        />
      )}
    </>
  );
}

/**
 * A Tab's Move menu: earlier, later, first and last on the tab bar. Focus
 * returns to the Tab's button on the tab bar.
 */
export function TabMoveMenu({
  actions,
  document,
  tab,
}: {
  actions: MoveActions;
  document: DashboardDocument;
  tab: Tab;
}) {
  const ids = document.tabs.map(({ id }) => id);
  const choices = stepChoices({ ids, shown: ids }, tab.id, (toIndex, index) => {
    // Clamped by `moveTab`, which leaves the Tab out first.
    actions.edit((current) => moveTab(current, tab.id, toIndex));
    actions.moved(tabMoved(tab.name, index, ids.length), tabFocusKey(tab.id));
  });
  return (
    <ChoiceMenu
      text="Move tab"
      label={`Move tab ${tab.name}`}
      choices={choices}
    />
  );
}

/**
 * Drops a dragged Placement at `toIndex` among those `shown` on its Tab, as
 * a Move menu's step does: an edit, and announced. A hidden Placement keeps
 * its place. Focus stays where dnd-kit leaves it: on the handle, after a
 * drag by keyboard. A drop where it started changes nothing.
 */
export function dropPlacement(
  { actions, tab }: { actions: MoveActions; tab: Tab },
  shown: readonly Movable[],
  { id: placementId, toIndex }: Drop
) {
  const ids = tab.placements.map(({ id }) => id);
  const list = { ids, shown: shown.map(({ id }) => id) };
  const target = dropTarget(list, placementId, toIndex);
  if (target === null) return;
  const { label } = shown[list.shown.indexOf(placementId)];
  actions.edit(withinTab(tab, placementId, target));
  actions.say(placementMoved(label, toIndex, shown.length));
}

/**
 * Drops a dragged Tab at `toIndex` on the tab bar, as its Move menu does:
 * an edit, and announced. A drop where it started changes nothing.
 */
export function dropTab(
  actions: MoveActions,
  document: DashboardDocument,
  { id: tabId, toIndex }: Drop
) {
  const ids = document.tabs.map(({ id }) => id);
  const target = dropTarget({ ids, shown: ids }, tabId, toIndex);
  if (target === null) return;
  const name = document.tabs[ids.indexOf(tabId)].name;
  actions.edit((current) => moveTab(current, tabId, target));
  actions.say(tabMoved(name, toIndex, ids.length));
}
