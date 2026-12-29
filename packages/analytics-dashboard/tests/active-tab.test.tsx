// Which Tab is shown (issues #39 and #68, ADR 0009): choosing a Tab is not an
// edit, a read-only document still shows each of its Tabs, and a Product that
// passes `activeTabId` is told through `onActiveTabChange` when the Tab to
// show changes.
import { cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Dashboard,
  type DashboardDocument,
} from "@arun-orbitronai/analytics-dashboard";
import { Autosave } from "../src/autosave";
import { DashboardSession } from "../src/session";
import {
  button,
  click,
  placementTitles,
  queryButton,
  savedDocument,
  tabNames,
  twoTabs,
} from "./editing";
import { advance, recordingAdapter } from "./saving";
import { settle, stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const widgets = [stubWidget("revenue").widget, stubWidget("orders").widget];
const shown = () => screen.getByRole("heading", { level: 2 }).textContent;

/** A Product that keeps the Tab to show itself, as one bound to a router does. */
async function renderBound(startTabId: string, follow = true) {
  const storage = recordingAdapter(twoTabs());
  const asked: string[] = [];
  function Product() {
    const [tabId, setTabId] = useState(startTabId);
    return (
      <Dashboard
        canAccessWidget={() => true}
        widgets={widgets}
        adapter={storage.adapter}
        activeTabId={tabId}
        onActiveTabChange={(next) => {
          asked.push(next);
          if (follow) setTabId(next);
        }}
      />
    );
  }
  render(<Product />);
  await settle();
  return { storage, asked };
}

describe("choosing a Tab", () => {
  it("is saved with a Dashboard that has been saved", async () => {
    const storage = recordingAdapter(twoTabs());
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={widgets}
        adapter={storage.adapter}
      />
    );
    await settle();

    click("Orders");

    expect(shown()).toBe("Orders");
    expect((await savedDocument(storage)).activeTabId).toBe("orders");
  });

  // Templates (issue #41) will give a first Dashboard several Tabs. Until
  // then only the autosave queue can be asked what it does with one.
  it("does not save a Dashboard never saved; the first edit carries it", async () => {
    const storage = recordingAdapter();
    const queue = new Autosave(storage.adapter, null, {
      status: () => {},
      conflict: () => {},
      saved: () => {},
    });
    const looking = { ...twoTabs(), activeTabId: "orders" };

    queue.note(looking);
    await advance(60_000);
    expect(storage.saves).toEqual([]);

    queue.schedule(looking);
    queue.note({ ...looking, activeTabId: "overview" });
    await advance(1000);
    expect(storage.saves).toEqual([{ name: "Overview", revision: null }]);
    expect((await storage.stored()).activeTabId).toBe("overview");
  });

  it("is ignored before the document has loaded", async () => {
    const storage = recordingAdapter(twoTabs());
    const session = new DashboardSession(storage.adapter);

    session.show("orders");
    session.start();
    await advance(5000);

    expect(storage.saves).toEqual([]);
    expect(session.store.getState().document?.activeTabId).toBe("overview");
  });

  it("shows a read-only document's Tabs, with no Edit mode, and saves nothing", async () => {
    const newer = { ...twoTabs(), schemaVersion: 2 } as unknown;
    const storage = recordingAdapter(newer as DashboardDocument);
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={widgets}
        adapter={storage.adapter}
      />
    );
    await settle();
    expect(queryButton("Customize")).toBeNull();

    click("Orders");
    await advance(60_000);

    expect(shown()).toBe("Orders");
    expect(placementTitles()).toEqual(["Title of orders"]);
    expect(storage.saves).toEqual([]);
    expect((await storage.stored()).activeTabId).toBe("overview");
  });
});

describe("a Product that decides the Tab", () => {
  it("is asked for the Tab chosen, and the Dashboard shows the Tab it answers with", async () => {
    const { asked } = await renderBound("overview");

    click("Orders");

    expect(asked).toEqual(["orders"]);
    expect(shown()).toBe("Orders");
    expect(button("Orders").getAttribute("aria-current")).toBe("page");
  });

  it("keeps its Tab shown until it answers", async () => {
    const { asked } = await renderBound("overview", false);

    click("Orders");

    expect(asked).toEqual(["orders"]);
    expect(shown()).toBe("Overview");
  });

  it("is not asked for the Tab already shown", async () => {
    const { asked } = await renderBound("orders");

    click("Orders");

    expect(asked).toEqual([]);
  });

  it("is asked for a Tab just added", async () => {
    const { storage, asked } = await renderBound("orders");
    click("Customize");

    click("Add tab");

    expect(shown()).toBe("Tab 3");
    const stored = await savedDocument(storage);
    expect(asked).toEqual([stored.tabs[2].id]);
  });

  it("is asked for the Tab that takes a deleted one's place", async () => {
    const { storage, asked } = await renderBound("orders");
    click("Customize");

    click("Delete tab");
    click("Delete");

    expect(asked).toEqual(["overview"]);
    expect(shown()).toBe("Overview");
    expect(tabNames()).toEqual(["Overview", "Add tab"]);
    expect((await savedDocument(storage)).activeTabId).toBe("overview");
  });

  it("is not asked when an edit leaves the shown Tab shown", async () => {
    const { storage, asked } = await renderBound("orders");
    click("Customize");

    click("Remove Title of orders");

    expect(asked).toEqual([]);
    const stored = await savedDocument(storage);
    expect(stored.tabs[1].placements).toEqual([]);
    // The edit was made on the Tab shown, so that is the Tab saved as active.
    expect(stored.activeTabId).toBe("orders");
  });

  it("saves nothing for an edit that changes nothing", async () => {
    const { storage } = await renderBound("orders");
    click("Customize");

    // The name it already has.
    click("Rename");
    await savedDocument(storage);

    expect(storage.saves).toEqual([]);
  });
});

describe("a Product that leaves the Tab to the Dashboard", () => {
  it("is still told the Tab chosen", async () => {
    const storage = recordingAdapter(twoTabs());
    const asked: string[] = [];
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={widgets}
        adapter={storage.adapter}
        onActiveTabChange={(tabId) => asked.push(tabId)}
      />
    );
    await settle();

    click("Orders");

    expect(asked).toEqual(["orders"]);
    expect(shown()).toBe("Orders");
  });
});

describe("an activeTabId that names no Tab", () => {
  it("shows the first Tab, and leaves the Product's id as it is", async () => {
    const { asked } = await renderBound("deleted-elsewhere");

    expect(shown()).toBe("Overview");
    expect(asked).toEqual([]);
  });
});
