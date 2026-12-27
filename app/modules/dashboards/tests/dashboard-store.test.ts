import { beforeEach, describe, expect, it } from "vitest";
import {
  createTestDb,
  fixedClock,
  seedBaseData,
  type TestDb,
} from "~/test/setup";
import { MAX_DOCUMENT_LENGTH, overviewDocument } from "../index";
import { createDashboardStore, type DashboardStore } from "../index.server";

let db: TestDb;
let store: DashboardStore;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  store = createDashboardStore(db, fixedClock());
  users = seedBaseData(db);
});

const renamed = (name: string) => {
  const document = overviewDocument();
  document.tabs[0].name = name;
  return document;
};

describe("load", () => {
  it("has nothing for a User who never saved", () => {
    expect(store.load(users.member.id)).toBeNull();
  });
});

describe("save", () => {
  it("stores a first document at Revision 1, read back as saved", () => {
    expect(store.save(users.member.id, overviewDocument(), null)).toEqual({
      revision: "1",
    });
    expect(store.load(users.member.id)).toEqual({
      document: overviewDocument(),
      revision: "1",
    });
  });

  it("saves over the stored Revision, and moves the Revision on", () => {
    store.save(users.member.id, overviewDocument(), null);
    expect(store.save(users.member.id, renamed("Week"), "1")).toEqual({
      revision: "2",
    });
    expect(store.load(users.member.id)).toEqual({
      document: renamed("Week"),
      revision: "2",
    });
  });

  it("refuses a save based on an older Revision, carrying what is stored", () => {
    store.save(users.member.id, overviewDocument(), null);
    store.save(users.member.id, renamed("From the laptop"), "1");

    expect(() =>
      store.save(users.member.id, renamed("From the phone"), "1")
    ).toThrow(
      expect.objectContaining({
        name: "DashboardError",
        status: 409,
        stored: { document: renamed("From the laptop"), revision: "2" },
        body: {
          message: "The Dashboard document was saved somewhere else since.",
          stored: { document: renamed("From the laptop"), revision: "2" },
        },
      })
    );
    expect(store.load(users.member.id)?.revision).toBe("2");
  });

  it("refuses a first save when something is stored already", () => {
    store.save(users.member.id, overviewDocument(), null);
    expect(() => store.save(users.member.id, renamed("Again"), null)).toThrow(
      expect.objectContaining({ status: 409 })
    );
  });

  it("refuses a save expecting a Revision when nothing is stored", () => {
    expect(() => store.save(users.member.id, overviewDocument(), "1")).toThrow(
      expect.objectContaining({ status: 409, stored: null })
    );
    expect(store.load(users.member.id)).toBeNull();
  });

  it("keeps each User's document apart", () => {
    store.save(users.member.id, renamed("Mine"), null);
    store.save(users.other.id, renamed("Theirs"), null);

    expect(store.load(users.member.id)?.document).toEqual(renamed("Mine"));
    expect(store.load(users.other.id)).toEqual({
      document: renamed("Theirs"),
      revision: "1",
    });
  });

  it("refuses a document over the size limit, and stores nothing", () => {
    const huge = { padding: "x".repeat(MAX_DOCUMENT_LENGTH) };
    expect(() => store.save(users.member.id, huge, null)).toThrow(
      expect.objectContaining({
        status: 413,
        body: { message: "The Dashboard document is too large." },
      })
    );
    expect(store.load(users.member.id)).toBeNull();
  });

  it("takes a document exactly at the size limit", () => {
    const padding = MAX_DOCUMENT_LENGTH - JSON.stringify({ p: "" }).length;
    const document = { p: "x".repeat(padding) };
    expect(store.save(users.member.id, document, null).revision).toBe("1");
  });
});
