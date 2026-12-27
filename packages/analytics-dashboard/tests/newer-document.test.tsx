// Edit mode, which will make the edits, is not built yet: these tests edit
// through the Dashboard's session, as it will (see saving.tsx).
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  Dashboard,
  type DashboardDocument,
} from "@arun-orbitronai/analytics-dashboard";
import { advance, recordingAdapter, renderSession } from "./saving";
import { documentWith, settle, stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTICE =
  "This Dashboard was saved by a newer release, so it cannot be changed here.";

/** A document as a newer release might save it: a later version, a new field. */
function newer(...widgetIds: string[]) {
  const document = documentWith(...widgetIds);
  return {
    ...document,
    schemaVersion: 2,
    filters: { region: "EMEA" },
    tabs: [
      { ...document.tabs[0], name: "Sales" },
      { ...document.tabs[0], id: "costs", name: "Costs", placements: [] },
    ],
  } as unknown as DashboardDocument;
}

const notice = () => screen.queryByRole("note");

describe("a Dashboard document a newer release saved", () => {
  it("shows its Tab and Placements, with a notice that it cannot be changed", async () => {
    const revenue = stubWidget("revenue");
    const storage = recordingAdapter(newer("revenue"));
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={storage.adapter}
      />
    );
    await settle();

    expect(notice()?.textContent).toBe(NOTICE);
    expect(screen.getByRole("heading", { name: "Sales" })).toBeTruthy();
    expect(screen.getByText("Title of revenue")).toBeTruthy();
    expect(
      screen.queryByText("Your Dashboard could not be loaded.")
    ).toBeNull();
  });

  it("shows any of its Tabs the host asks for", async () => {
    const storage = recordingAdapter(newer());
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={storage.adapter}
        activeTabId="costs"
      />
    );
    await settle();

    expect(screen.getByRole("heading", { name: "Costs" })).toBeTruthy();
  });

  it("accepts no edit, and never saves over it", async () => {
    const storage = recordingAdapter(newer());
    const { session, edit } = await renderSession(storage.adapter);

    edit("Mine");
    await advance(60_000);
    act(() => {
      session.stop();
      session.start();
    });
    await advance(60_000);

    expect(storage.saves).toEqual([]);
    expect(screen.getByRole("heading", { name: "Sales" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(notice()?.textContent).toBe(NOTICE);
    expect((await storage.stored()).schemaVersion).toBe(2);
  });

  it("is loaded once, even when started again", async () => {
    const storage = recordingAdapter(newer());
    const load = vi.spyOn(storage.adapter, "load");
    const { session } = await renderSession(storage.adapter);

    act(() => {
      session.stop();
      session.start();
    });
    await settle();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it("still fails to load when its Tabs cannot be shown", async () => {
    const document = { ...newer(), tabs: [] };
    const storage = recordingAdapter(document as DashboardDocument);
    await renderSession(storage.adapter);

    expect(
      screen.getByText("Your Dashboard could not be loaded.")
    ).toBeTruthy();
    expect(notice()).toBeNull();
  });

  it("shows no notice on a document this release saved", async () => {
    const storage = recordingAdapter(documentWith());
    const { edit } = await renderSession(storage.adapter);

    expect(notice()).toBeNull();
    edit("Mine");
    await advance(1000);
    expect(storage.saves).toEqual([{ name: "Mine", revision: "1" }]);
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { container } = render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={recordingAdapter(newer()).adapter}
      />
    );
    await settle();

    expect(notice()).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
  });
});
