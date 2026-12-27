import { StaleRevisionError } from "@arun-orbitronai/analytics-dashboard";
import { describe, expect, it, vi } from "vitest";
import { createFetchAdapter, fetchWidgetData } from "../client";
import { overviewDocument } from "../index";

/** A fetch that answers every request with `status` and `body` as JSON. */
function answering(status: number, body: unknown) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    Response.json(body, { status })
  );
}

describe("createFetchAdapter", () => {
  it("loads what the resource route says is stored", async () => {
    const stored = { document: overviewDocument(), revision: "3" };
    const fetch = answering(200, { stored });

    await expect(
      createFetchAdapter("/api/dashboard", fetch).load()
    ).resolves.toEqual(stored);
    expect(fetch).toHaveBeenCalledWith("/api/dashboard", {
      headers: { accept: "application/json" },
    });
  });

  it("loads nothing for a User with nothing stored", async () => {
    const adapter = createFetchAdapter(
      "/api/dashboard",
      answering(200, {
        stored: null,
      })
    );
    await expect(adapter.load()).resolves.toBeNull();
  });

  it("fails a load the route refuses", async () => {
    const adapter = createFetchAdapter("/api/dashboard", answering(401, {}));
    await expect(adapter.load()).rejects.toThrow(
      "Loading the Dashboard failed with 401."
    );
  });

  it.each([
    ["no stored key", {}],
    ["a Revision that is not text", { stored: { document: {}, revision: 3 } }],
  ])("fails a load whose answer has %s", async (_, body) => {
    const adapter = createFetchAdapter("/api/dashboard", answering(200, body));
    await expect(adapter.load()).rejects.toThrow();
  });

  it("fails a save whose answer has no Revision", async () => {
    const adapter = createFetchAdapter("/api/dashboard", answering(200, {}));
    await expect(adapter.save(overviewDocument(), null)).rejects.toThrow();
  });

  it("fails a 409 whose answer does not say what is stored", async () => {
    const adapter = createFetchAdapter("/api/dashboard", answering(409, {}));
    const failure = adapter.save(overviewDocument(), "3");
    await expect(failure).rejects.toThrow();
    await expect(failure).rejects.not.toBeInstanceOf(StaleRevisionError);
  });

  it("saves the document and its Revision with a PUT, and returns the new one", async () => {
    const fetch = answering(200, { revision: "4" });
    const adapter = createFetchAdapter("/api/dashboard", fetch);

    await expect(adapter.save(overviewDocument(), "3")).resolves.toEqual({
      revision: "4",
    });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/dashboard");
    expect(init).toMatchObject({
      method: "PUT",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
      },
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      document: overviewDocument(),
      expectedRevision: "3",
    });
  });

  it("turns a 409 into StaleRevisionError carrying what is stored", async () => {
    const stored = { document: overviewDocument(), revision: "5" };
    const adapter = createFetchAdapter(
      "/api/dashboard",
      answering(409, {
        message: "Saved somewhere else.",
        stored,
      })
    );

    const failure = adapter.save(overviewDocument(), "3");
    await expect(failure).rejects.toBeInstanceOf(StaleRevisionError);
    await expect(failure).rejects.toMatchObject({ stored });
  });

  it("turns a 409 over a deleted document into StaleRevisionError with nothing stored", async () => {
    const adapter = createFetchAdapter(
      "/api/dashboard",
      answering(409, {
        stored: null,
      })
    );
    await expect(adapter.save(overviewDocument(), "3")).rejects.toMatchObject({
      name: "StaleRevisionError",
      stored: null,
    });
  });

  it("fails a save the route refuses for another reason", async () => {
    const adapter = createFetchAdapter("/api/dashboard", answering(413, {}));
    await expect(adapter.save(overviewDocument(), null)).rejects.toThrow(
      "Saving the Dashboard failed with 413."
    );
  });

  it("uses the global fetch when given none", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ stored: null }));
    await expect(
      createFetchAdapter("/api/dashboard").load()
    ).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledOnce();
    fetch.mockRestore();
  });
});

describe("fetchWidgetData", () => {
  it("fetches the Widget's data by its ID, with the Placement's signal", async () => {
    const fetch = answering(200, { value: 7 });
    const { signal } = new AbortController();

    await expect(
      fetchWidgetData("/api/widgets", { signal, widgetId: "open tasks" }, fetch)
    ).resolves.toEqual({ value: 7 });
    expect(fetch).toHaveBeenCalledWith("/api/widgets/open%20tasks", {
      signal,
      headers: { accept: "application/json" },
    });
  });

  it("fails when the route does", async () => {
    const { signal } = new AbortController();
    await expect(
      fetchWidgetData(
        "/api/widgets",
        { signal, widgetId: "task-feed" },
        answering(404, {})
      )
    ).rejects.toThrow("Loading task-feed failed with 404.");
  });

  it("uses the global fetch when given none", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ value: 1 }));
    const { signal } = new AbortController();
    await expect(
      fetchWidgetData("/api/widgets", { signal, widgetId: "open-tasks" })
    ).resolves.toEqual({ value: 1 });
    fetch.mockRestore();
  });
});
