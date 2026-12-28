// Templates (issue #41, ADR 0009): a new User starts from their Roles'
// Templates, one Tab each, saved only once they first edit; a Template Tab
// follows its Template until the User edits it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  Dashboard,
  type DashboardDocument,
  type PersistenceAdapter,
  type Template,
} from "@arun-orbitronai/analytics-dashboard";
import { click, placementTitles, savedDocument, tabNames } from "./editing";
import { advance, named, recordingAdapter } from "./saving";
import { settle, stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const widgets = ["revenue", "costs", "orders", "stock"].map(
  (id) => stubWidget(id).widget
);

function template(
  named: Pick<Template, "id" | "revision" | "name">,
  ...widgetIds: string[]
): Template {
  return {
    ...named,
    placements: widgetIds.map((widgetId) => ({
      widgetId,
      size: { columns: 1, rows: 1 },
    })),
  };
}

const finance = template(
  { id: "finance", revision: "1", name: "Finance" },
  "revenue",
  "costs"
);
const operations = template(
  { id: "operations", revision: "1", name: "Operations" },
  "orders"
);

async function renderWith(
  adapter: PersistenceAdapter,
  loadTemplates?: () => Promise<readonly Template[]>
) {
  const view = render(
    <Dashboard
      widgets={widgets}
      adapter={adapter}
      canAccessWidget={() => true}
      loadTemplates={loadTemplates}
    />
  );
  await settle();
  return view;
}

const offering =
  (...templates: Template[]) =>
  async () =>
    templates;

/** The document a Dashboard leaves stored after a rename of the shown Tab. */
function renameShownTab(name: string) {
  click("Customize");
  fireEvent.change(screen.getByLabelText("Tab name"), {
    target: { value: name },
  });
  click("Rename");
}

/** Renders, renames the shown Tab, unmounts, and returns what was saved. */
async function savedAfterRename(
  storage: ReturnType<typeof recordingAdapter>,
  templates: Template[],
  name: string
): Promise<DashboardDocument> {
  await renderWith(storage.adapter, offering(...templates));
  renameShownTab(name);
  const stored = await savedDocument(storage);
  cleanup();
  return stored;
}

describe("a first-time User", () => {
  it("starts with one Tab per Template, in order, the first shown", async () => {
    await renderWith(recordingAdapter().adapter, offering(finance, operations));

    expect(tabNames()).toEqual(["Finance", "Operations"]);
    expect(placementTitles()).toEqual(["Title of revenue", "Title of costs"]);
  });

  it("starts with one empty Tab without loadTemplates", async () => {
    await renderWith(recordingAdapter().adapter);

    expect(tabNames()).toEqual(["Overview"]);
    expect(screen.getByText("No widgets yet.")).toBeTruthy();
  });

  it("saves nothing while only looking from Tab to Tab", async () => {
    const storage = recordingAdapter();
    await renderWith(storage.adapter, offering(finance, operations));

    fireEvent.click(screen.getByRole("button", { name: "Operations" }));
    await advance(5000);

    expect(placementTitles()).toEqual(["Title of orders"]);
    expect(storage.saves).toEqual([]);
    expect(await storage.stored()).toBeUndefined();
  });

  it("is saved with the first edit", async () => {
    const storage = recordingAdapter();

    const stored = await savedAfterRename(storage, [finance], "Mine");

    expect(storage.saves).toEqual([{ name: "Mine", revision: null }]);
    expect(stored.tabs[0]).toMatchObject({
      templateId: "finance",
      edited: true,
    });
  });

  it("gets the Templates as they are now on the next load, until the first edit", async () => {
    const storage = recordingAdapter();
    await renderWith(storage.adapter, offering(finance));
    cleanup();

    const changed = template(
      { id: "finance", revision: "2", name: "Finance" },
      "stock"
    );
    await renderWith(storage.adapter, offering(changed, operations));

    expect(tabNames()).toEqual(["Finance", "Operations"]);
    expect(placementTitles()).toEqual(["Title of stock"]);
  });

  it("shows the failure, and retries, when the Templates do not load", async () => {
    let fail = true;
    await renderWith(recordingAdapter().adapter, async () => {
      if (fail) throw new Error("Offline.");
      return [finance];
    });
    expect(
      screen.getByText("Your Dashboard could not be loaded.")
    ).toBeTruthy();

    fail = false;
    click("Retry");
    await settle();

    expect(tabNames()).toEqual(["Finance"]);
  });
});

describe("a returning User", () => {
  it("sees an untouched Template Tab follow its Template, and vanish with it", async () => {
    const storage = recordingAdapter();
    const stored = await savedAfterRename(
      storage,
      [operations, finance],
      "Ops"
    );
    expect(stored.tabs.map(({ name }) => name)).toEqual(["Ops", "Finance"]);

    const changed = template(
      { id: "finance", revision: "2", name: "Finance v2" },
      "stock"
    );
    await renderWith(storage.adapter, offering(operations, changed));
    expect(tabNames()).toEqual(["Ops", "Finance v2"]);
    fireEvent.click(screen.getByRole("button", { name: "Finance v2" }));
    expect(placementTitles()).toEqual(["Title of stock"]);
    cleanup();

    await renderWith(storage.adapter, offering(operations));
    expect(tabNames()).toEqual(["Ops"]);
  });

  it("keeps an edited Template Tab as theirs, whatever its Template does", async () => {
    const storage = recordingAdapter();
    await savedAfterRename(storage, [finance], "My finance");

    await renderWith(
      storage.adapter,
      offering(
        template({ id: "finance", revision: "2", name: "Finance v2" }, "stock")
      )
    );
    expect(tabNames()).toEqual(["My finance"]);
    expect(placementTitles()).toEqual(["Title of revenue", "Title of costs"]);
    cleanup();

    await renderWith(storage.adapter, offering());
    expect(tabNames()).toEqual(["My finance"]);
  });

  it("gets a new Template appended as a Tab", async () => {
    const storage = recordingAdapter();
    await savedAfterRename(storage, [finance], "Mine");

    await renderWith(storage.adapter, offering(finance, operations));

    expect(tabNames()).toEqual(["Mine", "Operations"]);
  });

  it("never gets back a Template whose Tab they deleted", async () => {
    const storage = recordingAdapter();
    await renderWith(storage.adapter, offering(finance, operations));
    click("Customize");
    click("Delete tab");
    click("Delete");
    await savedDocument(storage);
    cleanup();

    await renderWith(
      storage.adapter,
      offering(
        template({ id: "finance", revision: "2", name: "Finance" }, "stock"),
        operations
      )
    );

    expect(tabNames()).toEqual(["Operations"]);
  });

  it("saves a Template update only with their next edit", async () => {
    const storage = recordingAdapter();
    await savedAfterRename(storage, [finance], "Mine");
    const saves = storage.saves.length;

    await renderWith(storage.adapter, offering(finance, operations));
    await advance(5000);
    expect(storage.saves).toHaveLength(saves);

    renameShownTab("Mine again");
    const stored = await savedDocument(storage);
    expect(stored.tabs.map(({ name }) => name)).toEqual([
      "Mine again",
      "Operations",
    ]);
  });

  it("saves a Template update with a Tab chosen on a saved Dashboard", async () => {
    const storage = recordingAdapter();
    await savedAfterRename(storage, [finance], "Mine");

    await renderWith(storage.adapter, offering(finance, operations));
    fireEvent.click(screen.getByRole("button", { name: "Operations" }));
    const stored = await savedDocument(storage);

    expect(stored.tabs.map(({ name }) => name)).toEqual(["Mine", "Operations"]);
    expect(stored.activeTabId).toBe("template:operations");
  });

  it("brings the saved Dashboard used in a conflict up to the Templates", async () => {
    const storage = recordingAdapter(named("Overview"));
    await renderWith(storage.adapter, offering(operations));
    await storage.saveElsewhere(named("Theirs"));
    renameShownTab("Mine");
    await advance(1000);

    click("Use the saved Dashboard");
    click("Done");

    expect(tabNames()).toEqual(["Theirs", "Operations"]);
  });

  it("has no accessibility violations with Template Tabs", async () => {
    vi.useRealTimers();
    const view = await renderWith(
      recordingAdapter().adapter,
      offering(finance, operations)
    );

    expect((await axe(view.container)).violations).toEqual([]);
  });
});
