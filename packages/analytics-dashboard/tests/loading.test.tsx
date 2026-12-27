import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryAdapter,
  Dashboard,
  type PersistenceAdapter,
} from "@arun-orbitronai/analytics-dashboard";
import { named } from "./saving";
import { settle } from "./stubs";

afterEach(cleanup);

describe("loading the Dashboard document", () => {
  it("says it is loading until the adapter answers", async () => {
    const adapter: PersistenceAdapter = {
      load: () => new Promise(() => {}),
      save: vi.fn(),
    };
    render(
      <Dashboard canAccessWidget={() => true} widgets={[]} adapter={adapter} />
    );
    await settle();

    expect(screen.getByText("Loading your Dashboard…")).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("shows the stored document once loaded", async () => {
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={createMemoryAdapter(named("Mine"))}
      />
    );
    await settle();

    expect(screen.getByRole("heading", { name: "Mine" })).toBeTruthy();
    expect(screen.queryByText("Loading your Dashboard…")).toBeNull();
  });

  it("starts a User with no document on one empty Tab, Overview", async () => {
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={createMemoryAdapter()}
      />
    );
    await settle();

    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
    expect(screen.getByText("No widgets yet.")).toBeTruthy();
  });

  it("loads once, even when React mounts it twice", async () => {
    const adapter = createMemoryAdapter(named("Mine"));
    const load = vi.spyOn(adapter, "load");
    render(
      <StrictMode>
        <Dashboard
          canAccessWidget={() => true}
          widgets={[]}
          adapter={adapter}
        />
      </StrictMode>
    );
    await settle();

    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { name: "Mine" })).toBeTruthy();
  });

  it("says a failed load plainly, and loads again on Retry", async () => {
    const adapter = createMemoryAdapter(named("Mine"));
    vi.spyOn(adapter, "load").mockRejectedValueOnce(new Error("Offline."));
    render(
      <Dashboard canAccessWidget={() => true} widgets={[]} adapter={adapter} />
    );
    await settle();
    expect(
      screen.getByText("Your Dashboard could not be loaded.")
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();

    expect(
      screen.queryByText("Your Dashboard could not be loaded.")
    ).toBeNull();
    expect(screen.getByRole("heading", { name: "Mine" })).toBeTruthy();
  });

  it("says it is loading again while a Retry loads", async () => {
    const adapter = createMemoryAdapter(named("Mine"));
    vi.spyOn(adapter, "load")
      .mockRejectedValueOnce(new Error("Offline."))
      .mockReturnValueOnce(new Promise(() => {}));
    render(
      <Dashboard canAccessWidget={() => true} widgets={[]} adapter={adapter} />
    );
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();

    expect(screen.getByText("Loading your Dashboard…")).toBeTruthy();
    expect(
      screen.queryByText("Your Dashboard could not be loaded.")
    ).toBeNull();
  });

  it("fails to load a document it cannot read", async () => {
    const adapter: PersistenceAdapter = {
      load: async () => ({ document: { schemaVersion: 99 }, revision: "7" }),
      save: vi.fn(),
    };
    render(
      <Dashboard canAccessWidget={() => true} widgets={[]} adapter={adapter} />
    );
    await settle();

    expect(
      screen.getByText("Your Dashboard could not be loaded.")
    ).toBeTruthy();
    expect(adapter.save).not.toHaveBeenCalled();
  });
});
