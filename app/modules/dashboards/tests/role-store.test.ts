import { beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "~/db/schema";
import { createTestDb, seedBaseData } from "~/test/setup";
import { createRoleStore, type RoleStore } from "../index.server";

let store: RoleStore;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  const db = createTestDb();
  store = createRoleStore(db);
  users = seedBaseData(db);
});

describe("rolesOf", () => {
  it("is no Roles for a User given none", () => {
    expect(store.rolesOf(users.admin.id)).toEqual([]);
  });

  it("lists each Role given to the User, Operations first", () => {
    store.grant(users.member.id, UserRole.Finance);
    store.grant(users.member.id, UserRole.Operations);

    expect(store.rolesOf(users.member.id)).toEqual([
      UserRole.Operations,
      UserRole.Finance,
    ]);
  });

  it("keeps each User's Roles their own", () => {
    store.grant(users.member.id, UserRole.Operations);
    store.grant(users.other.id, UserRole.Finance);

    expect(store.rolesOf(users.member.id)).toEqual([UserRole.Operations]);
    expect(store.rolesOf(users.other.id)).toEqual([UserRole.Finance]);
    expect(store.rolesOf(users.admin.id)).toEqual([]);
  });
});

describe("grant", () => {
  it("gives a Role a User already has without a second one", () => {
    store.grant(users.member.id, UserRole.Operations);
    store.grant(users.member.id, UserRole.Operations);

    expect(store.rolesOf(users.member.id)).toEqual([UserRole.Operations]);
  });

  it("refuses a User who does not exist", () => {
    expect(() => store.grant(9999, UserRole.Operations)).toThrow();
  });
});
