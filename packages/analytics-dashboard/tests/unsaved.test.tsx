// A failed save the User retries by hand, and the browser's warning before a
// page with an unsaved edit goes (issue #7: "a manual Retry; beforeunload
// warning while unsaved").
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardSession } from "../src/session";
import {
  advance,
  named,
  recordingAdapter,
  rename,
  renderSession,
} from "./saving";
import { settle } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const status = () => screen.getByRole("status").textContent;
const retryNow = () => screen.queryByRole("button", { name: "Retry now" });

describe("Retry now", () => {
  it("shows while a failed save waits, and saves at once when clicked", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    expect(retryNow()).toBeNull();
    storage.then("fail");
    edit("Mine");
    await advance(1000);
    expect(status()).toBe("Could not save. Trying again…");

    fireEvent.click(retryNow() as HTMLElement);
    await advance(0);

    expect(storage.saves).toHaveLength(2);
    expect(status()).toBe("All changes saved.");
    expect(retryNow()).toBeNull();
    expect((await storage.stored()).tabs[0].name).toBe("Mine");
  });

  it("keeps the backoff going when the retry fails too", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    storage.then("fail", "fail");
    edit("Mine");
    await advance(1000);

    fireEvent.click(retryNow() as HTMLElement);
    await advance(0);
    expect(storage.saves).toHaveLength(2);
    await advance(1999);
    expect(storage.saves).toHaveLength(2);
    await advance(1);

    expect(storage.saves).toHaveLength(3);
    expect(status()).toBe("All changes saved.");
  });

  it("saves nothing when no save has failed", async () => {
    const storage = recordingAdapter(named("Overview"));
    const { session, edit } = await renderSession(storage.adapter);
    edit("Mine");

    act(() => session.retry());
    await advance(999);

    expect(storage.saves).toEqual([]);
  });

  it("does nothing while the document loads", () => {
    const session = new DashboardSession({
      load: () => new Promise(() => {}),
      save: () => Promise.reject(new Error("Not loaded.")),
    });
    session.start();

    expect(() => session.retry()).not.toThrow();
  });
});

describe("leaving the page", () => {
  /** Whether the browser would ask before the page goes. */
  function wouldWarn() {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  async function mounted() {
    const storage = recordingAdapter(named("Overview"));
    const session = new DashboardSession(storage.adapter);
    let unmount = () => {};
    act(() => {
      unmount = session.mount();
    });
    await settle();
    const edit = (name: string) => act(() => session.edit(rename(name)));
    return { storage, edit, unmount };
  }

  it("warns while an edit waits, is in flight or failed, and not once saved", async () => {
    const { storage, edit, unmount } = await mounted();
    expect(wouldWarn()).toBe(false);

    edit("Mine");
    expect(wouldWarn()).toBe(true);
    storage.then("hold");
    await advance(1000);
    expect(wouldWarn()).toBe(true);
    await storage.release();
    expect(wouldWarn()).toBe(false);

    storage.then("fail");
    edit("Again");
    await advance(1000);
    expect(wouldWarn()).toBe(true);
    unmount();
  });

  it("warns while a conflict waits on the User", async () => {
    const { storage, edit, unmount } = await mounted();
    await storage.saveElsewhere(named("Theirs"));
    edit("Mine");
    await advance(1000);

    expect(wouldWarn()).toBe(true);
    unmount();
  });

  it("does not warn while the document loads", () => {
    const errors: unknown[] = [];
    const record = (event: ErrorEvent) => errors.push(event.error);
    window.addEventListener("error", record);
    const session = new DashboardSession({
      load: () => new Promise(() => {}),
      save: () => Promise.reject(new Error("Not loaded.")),
    });
    const unmount = session.mount();

    expect(wouldWarn()).toBe(false);
    expect(errors).toEqual([]);
    unmount();
    window.removeEventListener("error", record);
  });

  it("saves a waiting edit as the Dashboard unmounts", async () => {
    const { storage, edit, unmount } = await mounted();
    edit("Mine");

    unmount();
    await advance(0);

    expect(storage.saves).toEqual([{ name: "Mine", revision: "1" }]);
  });

  it("stops listening once the Dashboard unmounts", async () => {
    const { storage, edit, unmount } = await mounted();
    storage.then("fail");
    edit("Mine");
    await advance(1000);

    unmount();

    expect(wouldWarn()).toBe(false);
  });
});
