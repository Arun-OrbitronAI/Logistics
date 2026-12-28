import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./sign-in";

// Each seeded User's Roles decide their Catalog and their Template Tabs. The
// last test saves Fay's Dashboard, so it runs after the others in this file.

const OPERATIONS_WIDGETS = [
  "Task board",
  "Tasks by User (top 50)",
  "Tasks over time",
  "Tasks opened each week",
];
const FINANCE_WIDGETS = ["Tasks by status", "Open and done by User"];
const EVERY_USERS_WIDGETS = ["Open tasks", "Tasks done"];

const dashboardOf = (page: Page) =>
  page.getByRole("region", { name: "Dashboard" });

async function openDashboard(page: Page, name: string) {
  await signIn(page, name);
  await page.goto("/dashboard");
  await expect(dashboardOf(page).getByText("Customize")).toBeVisible();
}

/** *Done*, which leaves Edit mode: before the DataTable's Done column. */
const doneButton = (page: Page) =>
  dashboardOf(page).getByRole("button", { name: "Done", exact: true }).first();

/** The names of the Tabs on the tab bar. */
const tabNames = (page: Page) =>
  dashboardOf(page)
    .getByRole("navigation", { name: "Tabs" })
    .getByRole("button");

/** The Widget titles the Catalog lists, read in Edit mode, then closed. */
async function catalog(page: Page): Promise<(string | undefined)[]> {
  const dashboard = dashboardOf(page);
  await dashboard.getByRole("button", { name: "Customize" }).click();
  await dashboard.getByRole("button", { name: "Add widgets" }).click();
  const dialog = page.getByRole("dialog", { name: "Add widgets" });
  await expect(dialog.getByRole("checkbox").first()).toBeVisible();
  const titles = await dialog
    .getByRole("checkbox")
    .evaluateAll((boxes) =>
      boxes.map((box) => (box as HTMLInputElement).labels?.[0]?.textContent)
    );
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await doneButton(page).click();
  return titles;
}

test("a User with both Roles sees both Template Tabs and both Catalogs", async ({
  page,
}) => {
  await openDashboard(page, "Sam Member");

  await expect(tabNames(page)).toHaveText(["Operations", "Finance"]);
  expect((await catalog(page)).sort()).toEqual(
    [...EVERY_USERS_WIDGETS, ...OPERATIONS_WIDGETS, ...FINANCE_WIDGETS].sort()
  );
});

test("a User with Operations keeps a revoked Placement hidden, still saved", async ({
  page,
}) => {
  await openDashboard(page, "Mo Member");
  const dashboard = dashboardOf(page);

  // Mo's own Tab, then the Operations Template appended as a Template Tab.
  await expect(tabNames(page)).toHaveText(["My week", "Operations"]);
  await expect(dashboard.getByRole("article")).toHaveCount(2);
  await expect(
    dashboard.getByRole("article", { name: "Tasks by status" })
  ).toHaveCount(0);
  const { stored } = await (await page.request.get("/api/dashboard")).json();
  expect(
    stored.document.tabs[0].placements.map(
      (placement: { widgetId: string }) => placement.widgetId
    )
  ).toEqual(["open-tasks", "tasks-by-status", "task-board"]);
  expect(
    (await page.request.get("/api/widgets/tasks-by-status")).status()
  ).toBe(403);

  expect((await catalog(page)).sort()).toEqual(
    [...EVERY_USERS_WIDGETS, ...OPERATIONS_WIDGETS].sort()
  );
});

test("a User with Finance sees the Finance Template Tab and Catalog", async ({
  page,
}) => {
  await openDashboard(page, "Fay Member");

  await expect(tabNames(page)).toHaveText(["Finance"]);
  expect((await page.request.get("/api/widgets/task-board")).status()).toBe(
    403
  );
  expect((await catalog(page)).sort()).toEqual(
    [...EVERY_USERS_WIDGETS, ...FINANCE_WIDGETS].sort()
  );
});

test("an Admin with no Roles has no Template Tabs and only the StatCards", async ({
  page,
}) => {
  await openDashboard(page, "Ada Admin");

  await expect(tabNames(page)).toHaveText(["Overview"]);
  await expect(dashboardOf(page).getByRole("article")).toHaveCount(0);
  expect((await catalog(page)).sort()).toEqual(EVERY_USERS_WIDGETS.sort());
  const { stored } = await (await page.request.get("/api/dashboard")).json();
  expect(stored).toBeNull();
});

test("the Tab shown is the one in ?tab=, and choosing a Tab changes it", async ({
  page,
}) => {
  await signIn(page, "Sam Member");
  await page.goto("/dashboard?tab=template:finance");
  const dashboard = dashboardOf(page);
  await expect(
    dashboard.getByRole("heading", { name: "Finance" })
  ).toBeVisible();

  await dashboard
    .getByRole("button", { name: "Operations", exact: true })
    .click();
  await expect(page).toHaveURL(/[?&]tab=template%3Aoperations/);
  await page.reload();
  await expect(
    dashboard.getByRole("heading", { name: "Operations" })
  ).toBeVisible();
});

// It saves Fay's Dashboard for good, so a retry would start from the saved
// edit and fail on its first step: it runs once, and fails for what it saw.
test.describe("saving", () => {
  test.describe.configure({ retries: 0 });

  test("an edit is saved and kept across reloads, and the Tab stops following its Template", async ({
    page,
  }) => {
    await openDashboard(page, "Fay Member");
    const dashboard = dashboardOf(page);
    await expect(
      dashboard.getByRole("article", { name: "Tasks by status" })
    ).toBeVisible();

    await dashboard.getByRole("button", { name: "Customize" }).click();
    await dashboard
      .getByRole("button", { name: "Remove Tasks by status" })
      .click();
    await doneButton(page).click();
    await expect(dashboard.getByText("All changes saved.")).toBeVisible();

    await page.reload();
    await expect(
      dashboard.getByRole("article", { name: "Tasks done" })
    ).toBeVisible();
    await expect(
      dashboard.getByRole("article", { name: "Tasks by status" })
    ).toHaveCount(0);
    const { stored } = await (await page.request.get("/api/dashboard")).json();
    expect(stored.revision).toBe("1");
    expect(stored.document.tabs).toMatchObject([
      { templateId: "finance", edited: true },
    ]);

    // A save from before it, with no Revision, is refused with what is stored.
    const stale = await page.request.put("/api/dashboard", {
      data: { document: stored.document, expectedRevision: null },
    });
    expect(stale.status()).toBe(409);
    expect(await stale.json()).toMatchObject({ stored });
  });
});
