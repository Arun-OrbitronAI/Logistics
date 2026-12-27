import { describe, expect, it } from "vitest";
import { TaskStatus, UserAccessLevel } from "~/db/schema";
import {
  canChangeTask,
  isDone,
  normalizeTitle,
  TITLE_MAX_LENGTH,
  titleSchema,
} from "../index";

const firstIssue = (input: string) =>
  titleSchema.safeParse(input).error?.issues[0]?.message;

describe("normalizeTitle", () => {
  it("trims and collapses inner whitespace", () => {
    expect(normalizeTitle("  Buy   milk \n now ")).toBe("Buy milk now");
  });
});

describe("titleSchema", () => {
  it("accepts a title and returns it normalised", () => {
    expect(titleSchema.parse("  Write  tests ")).toBe("Write tests");
  });

  it("refuses a title that is only whitespace, saying why", () => {
    expect(firstIssue("   ")).toBe("Give the task a title.");
  });

  it("accepts the maximum length and refuses one more, saying why", () => {
    expect(titleSchema.safeParse("a".repeat(TITLE_MAX_LENGTH)).success).toBe(
      true
    );
    expect(firstIssue("a".repeat(TITLE_MAX_LENGTH + 1))).toBe(
      `Keep the title under ${TITLE_MAX_LENGTH} characters.`
    );
  });
});

describe("canChangeTask", () => {
  const task = { ownerId: 7 };
  it("lets the owner change their task", () => {
    expect(
      canChangeTask({ id: 7, accessLevel: UserAccessLevel.Member }, task)
    ).toBe(true);
  });
  it("stops another member", () => {
    expect(
      canChangeTask({ id: 8, accessLevel: UserAccessLevel.Member }, task)
    ).toBe(false);
  });
  it("lets an admin change any task", () => {
    expect(
      canChangeTask({ id: 1, accessLevel: UserAccessLevel.Admin }, task)
    ).toBe(true);
  });
});

describe("isDone", () => {
  it("is true only for a done task", () => {
    expect(isDone({ status: TaskStatus.Done })).toBe(true);
    expect(isDone({ status: TaskStatus.Open })).toBe(false);
  });
});
