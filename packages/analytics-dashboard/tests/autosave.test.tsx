// Edit mode, which will make the edits, is not built yet: these tests edit
// through the Dashboard's session, as it will, and observe the page and the
// adapter.
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { retryDelay } from "../src/autosave";
import { DashboardSession } from "../src/session";
import {
  advance,
  named,
  recordingAdapter,
  rename,
  renderSession,
} from "./saving";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const status = () => screen.getByRole("status").textContent;

describe("autosave", () => {
  it("saves the latest edit once the User pauses for a second", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);

    edit("First");
    await advance(500);
    edit("Second");
    await advance(999);
    expect(storage.saves).toEqual([]);
    await advance(1);

    expect(storage.saves).toEqual([{ name: "Second", revision: "1" }]);
    expect((await storage.stored()).tabs[0].name).toBe("Second");
    expect(screen.getByRole("heading", { name: "Second" })).toBeTruthy();
  });

  it("saves the next edit from the Revision the last save returned", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);

    edit("First");
    await advance(1000);
    edit("Second");
    await advance(1000);

    expect(storage.saves).toEqual([
      { name: "First", revision: "1" },
      { name: "Second", revision: "2" },
    ]);
  });

  it("saves a first Dashboard only once its User edits it", async () => {
    const storage = recordingAdapter();
    const { edit } = await renderSession(storage.adapter);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
    await advance(60_000);
    expect(await storage.adapter.load()).toBeNull();

    edit("Mine");
    await advance(1000);

    expect(storage.saves).toEqual([{ name: "Mine", revision: null }]);
  });

  it("saves nothing for an edit that changes nothing", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session } = await renderSession(storage.adapter);

    act(() => session.edit((document) => document));
    await advance(5000);

    expect(storage.saves).toEqual([]);
  });

  it("says it is saving while a save is in flight", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    expect(status()).toBe("");

    storage.then("hold");
    edit("Mine");
    await advance(1000);
    expect(status()).toBe("Saving…");

    await storage.release();
    expect(status()).toBe("All changes saved.");
  });

  it("saves edits made during a save with the next one", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("hold");
    edit("First");
    await advance(1000);

    edit("Second");
    await advance(5000);
    expect(storage.saves).toHaveLength(1);
    await storage.release();
    await advance(999);
    expect(storage.saves).toHaveLength(1);
    await advance(1);

    expect(storage.saves).toEqual([
      { name: "First", revision: "1" },
      { name: "Second", revision: "2" },
    ]);
  });
});

describe("retrying a failed save", () => {
  it("waits one second, then twice as long each time, up to 30", () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([
      1000, 2000, 4000, 8000, 16_000, 30_000, 30_000,
    ]);
  });

  it("retries with backoff until the save goes through", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail", "fail");

    edit("Mine");
    await advance(1000);
    expect(storage.saves).toHaveLength(1);
    expect(status()).toBe("Could not save. Trying again…");
    await advance(999);
    expect(storage.saves).toHaveLength(1);
    await advance(1);
    expect(storage.saves).toHaveLength(2);
    await advance(1999);
    expect(storage.saves).toHaveLength(2);
    await advance(1);

    expect(storage.saves).toHaveLength(3);
    expect(status()).toBe("All changes saved.");
    expect((await storage.stored()).tabs[0].name).toBe("Mine");
  });

  it("retries with the latest edit, on the backoff, not the pause", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail", "fail");
    edit("First");
    await advance(1000);
    await advance(1000);

    edit("Second");
    await advance(1999);
    expect(storage.saves).toHaveLength(2);
    await advance(1);

    expect(storage.saves.map(({ name }) => name)).toEqual([
      "First",
      "First",
      "Second",
    ]);
  });

  it("starts the backoff again after a save goes through", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail");
    edit("First");
    await advance(2000);
    expect(storage.saves).toHaveLength(2);

    storage.then("fail");
    edit("Second");
    await advance(1000);
    expect(storage.saves).toHaveLength(3);
    await advance(1000);

    expect(storage.saves).toHaveLength(4);
  });
});

describe("stopping and starting", () => {
  it("saves what is waiting at once when stopped, and retries no more", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    storage.then("fail");

    edit("Mine");
    await act(async () => session.stop());
    expect(storage.saves).toHaveLength(1);
    await advance(60_000);

    expect(storage.saves).toHaveLength(1);
  });

  it("saves an edit made during a save at once, when stopped", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    storage.then("hold");
    edit("First");
    await advance(1000);
    edit("Second");
    act(() => session.stop());

    await storage.release();
    await advance(0);

    expect(storage.saves.map(({ name }) => name)).toEqual(["First", "Second"]);
  });

  it("picks a waiting save up again when started", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    storage.then("fail");
    edit("Mine");
    await act(async () => session.stop());

    act(() => session.start());
    await advance(999);
    expect(storage.saves).toHaveLength(1);
    await advance(1);

    expect(storage.saves).toHaveLength(2);
    expect((await storage.stored()).tabs[0].name).toBe("Mine");
  });

  it("starts with nothing waiting and saves nothing", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session } = await renderSession(storage.adapter);

    act(() => session.stop());
    act(() => session.start());
    await advance(5000);

    expect(storage.saves).toEqual([]);
    expect(status()).toBe("");
  });

  it("retries again once started", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    storage.then("fail", "fail");
    edit("Mine");
    await act(async () => session.stop());
    act(() => session.start());

    await advance(1000);
    expect(storage.saves).toHaveLength(2);
    await advance(2000);

    expect(storage.saves).toHaveLength(3);
    expect(status()).toBe("All changes saved.");
  });

  it("ignores an edit before the document has loaded", async () => {
    const storage = recordingAdapter(named("Overview"));
    const session = new DashboardSession(storage.adapter);

    session.edit(rename("Mine"));
    session.start();
    await advance(5000);

    expect(storage.saves).toEqual([]);
    expect(session.store.getState().document?.tabs[0].name).toBe("Overview");
  });
});
