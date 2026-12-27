// Edit mode, which will make the edits, is not built yet: these tests edit
// through the Dashboard's session, as it will (see saving.tsx).
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { createLocalStorageAdapter } from "@arun-orbitronai/analytics-dashboard";
import { advance, named, recordingAdapter, renderSession } from "./saving";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const dialog = () =>
  screen.queryByRole("alertdialog", {
    name: "Your Dashboard changed somewhere else",
  });
const button = (name: string) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status").textContent;

/** A Dashboard whose document another device saved over since it loaded. */
async function conflicted() {
  const storage = recordingAdapter(named("Overview"));
  const rendered = await renderSession(storage.adapter);
  await storage.saveElsewhere(named("Theirs"));
  rendered.edit("Mine");
  await advance(1000);
  return { storage, ...rendered };
}

describe("a save refused for a stale Revision", () => {
  it("asks the User which Dashboard to keep", async () => {
    await conflicted();

    const shown = dialog();
    expect(shown?.getAttribute("aria-modal")).toBe("true");
    expect(
      document.getElementById(shown?.getAttribute("aria-describedby") ?? "")
        ?.textContent
    ).toBe(
      "It was saved in another place while you were editing it here. Choose which to keep."
    );
    expect(button("Use the saved Dashboard")).toBeTruthy();
    expect(document.activeElement).toBe(button("Keep mine"));
    expect(status()).toBe("Not saved: choose which to keep.");
  });

  it("saves nothing more until the User chooses", async () => {
    const { storage, edit } = await conflicted();

    edit("Mine again");
    await advance(60_000);

    expect(storage.saves).toHaveLength(1);
    expect(dialog()).toBeTruthy();
  });

  it("shows the saved Dashboard when the User uses it, and drops their edit", async () => {
    const { storage, edit } = await conflicted();

    fireEvent.click(button("Use the saved Dashboard"));
    await advance(60_000);

    expect(dialog()).toBeNull();
    expect(screen.getByRole("heading", { name: "Theirs" })).toBeTruthy();
    expect(status()).toBe("All changes saved.");
    expect(storage.saves).toHaveLength(1);
    expect((await storage.stored()).tabs[0].name).toBe("Theirs");

    edit("Next");
    await advance(1000);
    expect(storage.saves.at(-1)).toEqual({ name: "Next", revision: "2" });
    expect((await storage.stored()).tabs[0].name).toBe("Next");
  });

  it("saves the next edit after a retry ended in a conflict", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail");
    edit("Mine");
    await advance(1000);
    await storage.saveElsewhere(named("Theirs"));
    await advance(1000);
    expect(dialog()).toBeTruthy();

    fireEvent.click(button("Use the saved Dashboard"));
    edit("Next");
    await advance(1000);

    expect(storage.saves.at(-1)).toEqual({ name: "Next", revision: "2" });
    expect((await storage.stored()).tabs[0].name).toBe("Next");
  });

  it("waits one second before retrying a failed Keep mine", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail");
    edit("Mine");
    await advance(1000);
    await storage.saveElsewhere(named("Theirs"));
    await advance(1000);
    storage.then("fail");

    fireEvent.click(button("Keep mine"));
    await advance(0);
    expect(storage.saves).toHaveLength(3);
    await advance(999);
    expect(storage.saves).toHaveLength(3);
    await advance(1);

    expect(storage.saves).toHaveLength(4);
    expect((await storage.stored()).tabs[0].name).toBe("Mine");
  });

  it("saves the User's Dashboard over the saved one when they keep theirs", async () => {
    const { storage, edit } = await conflicted();
    edit("Mine, edited since");

    fireEvent.click(button("Keep mine"));
    await advance(0);

    expect(dialog()).toBeNull();
    expect(status()).toBe("All changes saved.");
    expect(storage.saves.at(-1)).toEqual({
      name: "Mine, edited since",
      revision: "2",
    });
    expect((await storage.stored()).tabs[0].name).toBe("Mine, edited since");
    expect(
      screen.getByRole("heading", { name: "Mine, edited since" })
    ).toBeTruthy();
  });

  it("offers only Keep mine when the saved Dashboard cannot be read", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    await storage.saveElsewhere({
      ...named("Newer"),
      schemaVersion: 2,
    } as never);
    edit("Mine");
    await advance(1000);

    expect(dialog()).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Use the saved Dashboard" })
    ).toBeNull();
    act(() => session.useStored());
    expect(dialog()).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Mine" })).toBeTruthy();
    fireEvent.click(button("Keep mine"));
    await advance(0);
    expect((await storage.stored()).tabs[0].name).toBe("Mine");
  });

  it("offers only Keep mine when the Dashboard was deleted elsewhere, and saves it again", async () => {
    const adapter = createLocalStorageAdapter("deleted-elsewhere");
    await adapter.save(named("Overview"), null);
    const { edit } = await renderSession(adapter);
    localStorage.removeItem("deleted-elsewhere");
    edit("Mine");
    await advance(1000);

    const shown = dialog();
    expect(
      document.getElementById(shown?.getAttribute("aria-describedby") ?? "")
        ?.textContent
    ).toBe(
      "It was deleted in another place while you were editing it here. Keep yours to save it again."
    );
    expect(
      screen.queryByRole("button", { name: "Use the saved Dashboard" })
    ).toBeNull();
    fireEvent.click(button("Keep mine"));
    await advance(0);

    expect(dialog()).toBeNull();
    expect(await adapter.load()).toMatchObject({ revision: "1" });
    localStorage.clear();
  });

  it("ignores a choice with no conflict to resolve", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session } = await renderSession(storage.adapter);

    act(() => {
      session.useStored();
      session.keepMine();
    });
    await advance(5000);

    expect(storage.saves).toEqual([]);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
  });

  it("has no accessibility violations", async () => {
    const { view } = await conflicted();
    vi.useRealTimers();

    expect((await axe(view.container)).violations).toEqual([]);
  });
});
