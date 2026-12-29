// A Dashboard saved in another window, noticed when its User comes back to
// this one (issue #93).
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  createMemoryAdapter,
  type DashboardDocument,
  type PersistenceAdapter,
} from "@arun-orbitronai/analytics-dashboard";
import { DashboardSession } from "../src/session";
import { tabsElsewhere } from "../src/elsewhere";
import { advance, recordingAdapter, rename, renderSession } from "./saving";
import { settle } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A document of empty Tabs, each with its name as its id. */
function tabs(...names: string[]): DashboardDocument {
  return {
    schemaVersion: 1,
    activeTabId: names[0],
    tabs: names.map((name) => ({
      id: name,
      name,
      placements: [],
      templateId: null,
      edited: true,
    })),
  };
}

const NOTE = "Updated from another window or device.";
const note = () => screen.queryByText(NOTE);
const dialog = () => screen.queryByRole("alertdialog");
const tabNames = () =>
  [
    ...screen
      .getByRole("navigation", { name: "Tabs" })
      .querySelectorAll("li button"),
  ].map((button) => button.textContent);
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

/** A Dashboard mounted as `<Dashboard>` mounts it, listening for its User. */
async function mounted(adapter: PersistenceAdapter) {
  const rendered = await renderSession(adapter);
  const unmount = rendered.session.mount();
  return { ...rendered, unmount };
}

/** The User comes back to this window. */
async function comeBack() {
  act(() => void window.dispatchEvent(new Event("focus")));
  await settle();
}

async function openWith(...names: string[]) {
  const storage = recordingAdapter(tabs(...names));
  return { storage, ...(await mounted(storage.adapter)) };
}

describe("coming back with every edit saved", () => {
  it("shows the Dashboard saved elsewhere, and says so", async () => {
    const { storage, unmount } = await openWith("Overview", "Demo");
    await storage.saveElsewhere(tabs("Overview"));
    expect(tabNames()).toEqual(["Overview", "Demo"]);

    await comeBack();

    expect(tabNames()).toEqual(["Overview"]);
    expect(note()?.tagName).toBe("OUTPUT");
    expect(dialog()).toBeNull();
    expect(storage.saves).toEqual([]);
    unmount();
  });

  it("saves the next edit over it, and drops the note", async () => {
    const { storage, edit, unmount } = await openWith("Overview", "Demo");
    await storage.saveElsewhere(tabs("Overview"));
    await comeBack();

    edit("Mine");
    expect(note()).toBeNull();
    await advance(1000);

    expect(dialog()).toBeNull();
    expect(storage.saves).toEqual([{ name: "Mine", revision: "2" }]);
    unmount();
  });

  it("keeps the Tab shown here, when it is still there", async () => {
    const { session, storage, unmount } = await openWith("A", "B", "C");
    act(() => session.show("B"));
    await advance(1000);
    await storage.saveElsewhere(tabs("A", "B"));

    await comeBack();

    expect(tabNames()).toEqual(["A", "B"]);
    expect(heading()).toBe("B");
    unmount();
  });

  it("says nothing when only the Tab shown elsewhere differs", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    await storage.saveElsewhere({ ...tabs("A", "B"), activeTabId: "B" });

    await comeBack();

    expect(heading()).toBe("A");
    expect(note()).toBeNull();
    edit("Mine");
    await advance(1000);
    expect(dialog()).toBeNull();
    unmount();
  });

  it("says nothing when nothing changed", async () => {
    const { storage, unmount } = await openWith("Overview");

    await comeBack();
    await advance(5000);

    expect(note()).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(storage.saves).toEqual([]);
    unmount();
  });

  it("does not ask for a Tab chosen on the way back, and saves the choice", async () => {
    const { session, storage, unmount } = await openWith("A", "B", "C");
    await storage.saveElsewhere(tabs("A", "B"));
    act(() => session.show("B"));

    await comeBack();
    expect(dialog()).toBeNull();
    expect(note()).toBeTruthy();
    expect(heading()).toBe("B");
    await advance(1000);

    expect(dialog()).toBeNull();
    expect(storage.saves).toEqual([{ name: "A", revision: "2" }]);
    expect((await storage.stored()).activeTabId).toBe("B");
    unmount();
  });

  it("shows one a newer release saved read-only, and never saves over it", async () => {
    const { session, storage, unmount } = await openWith("A", "B");
    await storage.saveElsewhere({
      ...tabs("A", "B", "C"),
      schemaVersion: 2,
    } as never);
    act(() => session.show("B"));

    await comeBack();
    await advance(5000);

    expect(screen.getByRole("note").textContent).toContain("newer release");
    expect(storage.saves).toEqual([]);
    unmount();
  });

  it("has no accessibility violations", async () => {
    const { storage, view, unmount } = await openWith("Overview", "Demo");
    await storage.saveElsewhere(tabs("Overview"));
    await comeBack();
    vi.useRealTimers();

    expect((await axe(view.container)).violations).toEqual([]);
    unmount();
  });
});

describe("coming back with an edit not saved", () => {
  it("asks which to keep, and names the Tabs deleted and added elsewhere", async () => {
    const { storage, edit, unmount } = await openWith("Overview", "Demo");
    await storage.saveElsewhere(tabs("Overview", "Plans"));
    edit("Mine");

    await comeBack();

    const described = dialog()?.getAttribute("aria-describedby") ?? "";
    expect(
      [...(document.getElementById(described)?.children ?? [])].map(
        (line) => line.textContent
      )
    ).toEqual([
      "It was saved in another place while you were editing it here. Choose which to keep.",
      "The Tab “Demo” was deleted there. Keeping yours brings it back.",
      "The Tab “Plans” was added there. Keeping yours removes it.",
    ]);
    expect(tabNames()).toEqual(["Mine", "Demo"]);
    expect(note()).toBeNull();
    await advance(5000);
    await comeBack();
    expect(storage.saves).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Keep mine" }));
    await advance(0);
    expect(storage.saves).toEqual([{ name: "Mine", revision: "2" }]);
    unmount();
  });

  it("still asks once a Tab is chosen after the edit", async () => {
    const { session, storage, edit, unmount } = await openWith("A", "B");
    await storage.saveElsewhere(tabs("A"));
    edit("Mine");
    act(() => session.show("B"));

    await comeBack();

    expect(dialog()).toBeTruthy();
    unmount();
  });

  it("still asks while a failed save of the edit waits to retry", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    storage.then("fail");
    edit("Mine");
    await advance(1000);
    await storage.saveElsewhere(tabs("A"));

    await comeBack();

    expect(dialog()).toBeTruthy();
    unmount();
  });

  it("does not ask again about an edit already saved, or dropped", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    edit("Mine");
    await advance(1000);
    await storage.saveElsewhere(tabs("A"));
    await comeBack();
    expect(dialog()).toBeNull();

    await storage.saveElsewhere(tabs("A", "C"));
    edit("Mine again");
    await comeBack();
    fireEvent.click(
      screen.getByRole("button", { name: "Use the saved Dashboard" })
    );
    await storage.saveElsewhere(tabs("A", "D"));
    await comeBack();

    expect(dialog()).toBeNull();
    expect(tabNames()).toEqual(["A", "D"]);
    unmount();
  });

  it("names what changed since the last save here, not since the load", async () => {
    const { session, storage, edit, unmount } = await openWith("A");
    act(() =>
      session.edit((current) => ({
        ...current,
        tabs: [...current.tabs, tabs("New").tabs[0]],
      }))
    );
    await advance(1000);
    await storage.saveElsewhere(tabs("A"));
    edit("Mine");

    await comeBack();

    expect(dialog()?.textContent).toContain("The Tab “New” was deleted there.");
    unmount();
  });
});

describe("coming back when there is nothing to show", () => {
  it("ignores a load that fails, and looks again the next time", async () => {
    const { storage, unmount } = await openWith("A", "B");
    await storage.saveElsewhere(tabs("A"));
    vi.spyOn(storage.adapter, "load").mockRejectedValueOnce(new Error("Off."));

    await comeBack();
    expect(tabNames()).toEqual(["A", "B"]);
    expect(note()).toBeNull();

    await comeBack();
    expect(tabNames()).toEqual(["A"]);
    unmount();
  });

  it("leaves a Dashboard deleted elsewhere for the next save to find", async () => {
    const { storage, unmount } = await openWith("A", "B");
    vi.spyOn(storage.adapter, "load").mockResolvedValue(null);

    await comeBack();

    expect(tabNames()).toEqual(["A", "B"]);
    expect(dialog()).toBeNull();
    unmount();
  });

  it("leaves one it cannot read for the next save to find", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    await storage.saveElsewhere({ nothing: true } as never);

    await comeBack();
    expect(tabNames()).toEqual(["A", "B"]);
    expect(note()).toBeNull();

    edit("Mine");
    await advance(1000);
    expect(dialog()).toBeTruthy();
    unmount();
  });

  it("does nothing before the document has loaded", async () => {
    const adapter = createMemoryAdapter();
    const load = vi.spyOn(adapter, "load");
    const session = new DashboardSession(adapter);

    await session.refresh();

    expect(load).not.toHaveBeenCalled();
    expect(session.store.getState().document).toBeNull();
  });
});

describe("coming back around a save", () => {
  it("leaves a save in flight to find out for itself", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    storage.then("hold");
    edit("Mine");
    await advance(1000);
    await storage.saveElsewhere(tabs("A"));

    await comeBack();
    expect(dialog()).toBeNull();
    expect(tabNames()).toEqual(["Mine", "B"]);

    await storage.release();
    expect(dialog()).toBeTruthy();
    unmount();
  });

  it("drops an answer older than a save finished since", async () => {
    const { storage, edit, unmount } = await openWith("A", "B");
    let answer = () => {};
    vi.spyOn(storage.adapter, "load").mockReturnValueOnce(
      new Promise((resolve) => {
        answer = () => resolve({ document: tabs("Old"), revision: "old" });
      })
    );
    await comeBack();
    edit("Mine");
    await advance(1000);

    answer();
    await settle();

    expect(tabNames()).toEqual(["Mine", "B"]);
    expect(dialog()).toBeNull();
    unmount();
  });
});

describe("when it looks", () => {
  const visibility = async (state: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await settle();
  };

  it("looks when its browser tab is shown, not when it is hidden", async () => {
    const { storage, unmount } = await openWith("A", "B");
    await storage.saveElsewhere(tabs("A"));

    await visibility("hidden");
    expect(tabNames()).toEqual(["A", "B"]);
    await visibility("visible");
    expect(tabNames()).toEqual(["A"]);
    unmount();
  });

  it("stops looking once unmounted", async () => {
    const { storage, unmount } = await openWith("A");
    const load = vi.spyOn(storage.adapter, "load");
    unmount();

    await comeBack();
    await visibility("visible");

    expect(load).not.toHaveBeenCalled();
  });
});

describe("tabsElsewhere", () => {
  it("does not name a Tab deleted on both sides, or added here", () => {
    const synced = tabs("A", "B", "C");
    const mine = rename("Mine")(tabs("A", "C", "Here"));

    expect(tabsElsewhere(synced, tabs("A"), mine)).toEqual({
      deleted: [synced.tabs[2]],
      added: [],
    });
  });
});
