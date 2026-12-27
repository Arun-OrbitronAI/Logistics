import { afterEach, describe, expect, it } from "vitest";
import {
  createLocalStorageAdapter,
  createMemoryAdapter,
  type DashboardDocument,
  type PersistenceAdapter,
  StaleRevisionError,
} from "@arun-orbitronai/analytics-dashboard";
import { documentWith } from "./stubs";

afterEach(() => localStorage.clear());

/** What a save threw, or a failure if it did not. */
async function refusal(save: Promise<unknown>) {
  const error = await save.then(
    () => expect.fail("The save was not refused."),
    (error: unknown) => error
  );
  expect(error).toBeInstanceOf(StaleRevisionError);
  return error as StaleRevisionError;
}

const named = (name: string): DashboardDocument => ({
  ...documentWith("revenue"),
  tabs: [{ ...documentWith("revenue").tabs[0], name }],
});

describe.each<[string, (initial?: DashboardDocument) => PersistenceAdapter]>([
  ["the in-memory adapter", createMemoryAdapter],
  [
    "the localStorage adapter",
    (initial) => {
      const adapter = createLocalStorageAdapter("dashboard");
      if (initial) void adapter.save(initial, null);
      return adapter;
    },
  ],
])("%s", (_, create) => {
  it("loads nothing before the first save", async () => {
    expect(await create().load()).toBeNull();
  });

  it("saves the first document over no Revision, at Revision 1", async () => {
    const adapter = create();

    expect(await adapter.save(named("Mine"), null)).toEqual({ revision: "1" });
    expect(await adapter.load()).toEqual({
      document: named("Mine"),
      revision: "1",
    });
  });

  it("gives each save a new Revision, and loads the last", async () => {
    const adapter = create(named("First"));

    expect(await adapter.save(named("Second"), "1")).toEqual({
      revision: "2",
    });
    expect(await adapter.save(named("Third"), "2")).toEqual({
      revision: "3",
    });
    expect(await adapter.load()).toEqual({
      document: named("Third"),
      revision: "3",
    });
  });

  it("refuses a save from a stale Revision, carrying what is stored", async () => {
    const adapter = create(named("First"));
    await adapter.save(named("Theirs"), "1");

    const error = await refusal(adapter.save(named("Mine"), "1"));

    expect(error.stored).toEqual({ document: named("Theirs"), revision: "2" });
    expect(error.name).toBe("StaleRevisionError");
    expect(error.message).toBe(
      "The Dashboard document was saved somewhere else since."
    );
    expect((await adapter.load())?.document).toEqual(named("Theirs"));
  });

  it("refuses a first save once a document is stored", async () => {
    const adapter = create(named("Theirs"));

    const error = await refusal(adapter.save(named("Mine"), null));

    expect(error.stored?.revision).toBe("1");
  });

  it("keeps a copy, not the document it was given", async () => {
    const adapter = create();
    const document = named("Mine");
    await adapter.save(document, null);
    document.tabs[0].name = "Changed";

    const loaded = await adapter.load();
    expect(loaded?.document).toEqual(named("Mine"));
  });
});

describe("the in-memory adapter", () => {
  it("starts holding a copy of the document it was given, at Revision 1", async () => {
    const document = named("Mine");
    const adapter = createMemoryAdapter(document);
    document.tabs[0].name = "Changed";

    expect(await adapter.load()).toEqual({
      document: named("Mine"),
      revision: "1",
    });
  });

  it("hands out copies the caller may change", async () => {
    const adapter = createMemoryAdapter(named("Mine"));
    const loaded = await adapter.load();
    const document = loaded?.document as DashboardDocument;
    document.tabs[0].name = "Changed";

    expect((await adapter.load())?.document).toEqual(named("Mine"));
  });
});

describe("the localStorage adapter", () => {
  it("keeps the document and its Revision as JSON under its key", async () => {
    await createLocalStorageAdapter("mine").save(named("Mine"), null);

    expect(JSON.parse(localStorage.getItem("mine") ?? "null")).toEqual({
      document: named("Mine"),
      revision: "1",
    });
    expect(await createLocalStorageAdapter("other").load()).toBeNull();
  });

  it("finds a document another adapter on the same key saved", async () => {
    await createLocalStorageAdapter("mine").save(named("Mine"), null);

    expect(await createLocalStorageAdapter("mine").load()).toEqual({
      document: named("Mine"),
      revision: "1",
    });
  });

  it("gives a new Revision over one it did not write", async () => {
    localStorage.setItem(
      "mine",
      JSON.stringify({ document: named("Theirs"), revision: "etag-a" })
    );
    const adapter = createLocalStorageAdapter("mine");

    const { revision } = await adapter.save(named("Mine"), "etag-a");
    expect(revision).toBe("1");
    await expect(adapter.save(named("Again"), "etag-a")).rejects.toThrow(
      StaleRevisionError
    );
    expect(await adapter.save(named("Again"), revision)).toEqual({
      revision: "2",
    });
  });

  it.each([
    ["is not JSON", "not JSON"],
    ["has no Revision", JSON.stringify({ document: named("Theirs") })],
    ["is nothing it wrote", "null"],
  ])(
    "loads a value that %s as a document no release reads, at the empty Revision",
    async (_, value) => {
      localStorage.setItem("mine", value);

      expect(await createLocalStorageAdapter("mine").load()).toEqual({
        document: value,
        revision: "",
      });
    }
  );

  it("refuses a save over a value it cannot read, until the User keeps theirs", async () => {
    localStorage.setItem("mine", "not JSON");
    const adapter = createLocalStorageAdapter("mine");

    const error = await refusal(adapter.save(named("Mine"), null));

    expect(error.stored).toEqual({ document: "not JSON", revision: "" });
    expect(await adapter.save(named("Mine"), "")).toEqual({ revision: "1" });
    expect((await adapter.load())?.document).toEqual(named("Mine"));
  });

  it("uses the storage it is given", async () => {
    const storage = new Map<string, string>();
    const adapter = createLocalStorageAdapter("mine", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    } as unknown as Storage);
    await adapter.save(named("Mine"), null);

    expect(storage.has("mine")).toBe(true);
    expect(localStorage.length).toBe(0);
  });
});

describe("a Dashboard deleted elsewhere", () => {
  it("refuses a save that expects a Revision, carrying nothing stored", async () => {
    const adapter = createLocalStorageAdapter("dashboard");
    await adapter.save(named("Mine"), null);
    localStorage.removeItem("dashboard");

    const error = await refusal(adapter.save(named("Mine, edited"), "1"));

    expect(error.stored).toBeNull();
    expect(await adapter.load()).toBeNull();
  });
});
