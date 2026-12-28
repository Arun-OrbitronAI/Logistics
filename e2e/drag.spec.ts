import { expect, type Locator, type Page, test } from "@playwright/test";

// Drag and drop in Edit mode (issue #40): Placements of mixed sizes within
// the Layout, and Tabs within the tab bar, by their handles. Each test keeps
// its saves in the page: the Dashboard resource route's PUT is answered here,
// so the seeded document the other tests read is never changed.

type Saved = { tabs: { id: string; placements: { id: string }[] }[] };

async function openDashboard(page: Page) {
  await page.goto("/login");
  await page.getByRole("button").first().click();
  await page.waitForURL("**/tasks");
  const saves: Saved[] = [];
  await page.route("**/api/dashboard", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    saves.push(route.request().postDataJSON().document);
    await route.fulfill({ json: { revision: `in-page-${saves.length}` } });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(
    dashboard.getByRole("heading", { name: "Overview" })
  ).toBeVisible();
  await dashboard.getByRole("button", { name: "Customize" }).click();
  // dnd-kit loads in Edit mode only: the Layout and the tab bar say when.
  await expect(dashboard.locator("[data-drag-ready]")).toHaveCount(2);
  return { dashboard, saves };
}

/** Each seeded Overview Placement's id, by its Widget's title. */
const OVERVIEW_IDS: Record<string, string> = {
  "Open tasks": "overview-open-tasks",
  "Tasks done": "overview-tasks-done",
  "Overdue tasks": "overview-overdue-tasks",
  "Task feed": "overview-task-feed",
  "Tasks by User (top 50)": "overview-tasks-by-user",
  "Tasks over time": "overview-tasks-over-time",
  "Tasks by status": "overview-tasks-by-status",
  "Open and done by User": "overview-tasks-by-user-chart",
  "Task age": "overview-open-tasks-by-age",
};

/** The shown Tab's Placements, by title, in the order the Layout shows. */
const titles = (dashboard: Locator) =>
  dashboard.getByRole("article").locator("h3").allTextContents();

/** Drags `handle` with the mouse onto the middle of `target`, in steps. */
async function drag(page: Page, handle: Locator, target: Locator) {
  await handle.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  if (!from) throw new Error("The drag handle is not on the page.");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const to = await target.boundingBox();
  if (!to) throw new Error("The drop target is not on the page.");
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 20,
  });
  await page.mouse.move(to.x + to.width / 2 + 2, to.y + to.height / 2, {
    steps: 2,
  });
  await page.mouse.up();
}

test("every Placement keeps its controls on one line in Edit mode", async ({
  page,
}) => {
  const { dashboard } = await openDashboard(page);
  for (const title of Object.keys(OVERVIEW_IDS)) {
    const frame = dashboard.getByRole("article", { name: title });
    const middles = await Promise.all(
      [`Refresh ${title}`, `Move ${title}`, `Remove ${title}`].map(
        async (name) => {
          const box = await frame
            .getByRole("button", { name, exact: true })
            .boundingBox();
          if (!box) throw new Error(`"${name}" is not on the page.`);
          return box.y + box.height / 2;
        }
      )
    );
    expect(
      Math.max(...middles) - Math.min(...middles),
      `the controls of ${title}`
    ).toBeLessThan(4);
  }
});

test("a User drags a 2×2 Placement before 1×1 ones, and it is saved in that order", async ({
  page,
}) => {
  const { dashboard, saves } = await openDashboard(page);
  const frame = (title: string) =>
    dashboard.getByRole("article", { name: title });

  await drag(
    page,
    dashboard.getByRole("button", { name: "Drag Tasks by User (top 50)" }),
    frame("Open tasks")
  );

  await expect
    .poll(() => titles(dashboard))
    .toEqual([
      "Tasks by User (top 50)",
      "Open tasks",
      "Tasks done",
      "Overdue tasks",
      "Task feed",
      "Tasks over time",
      "Tasks by status",
      "Open and done by User",
      "Task age",
    ]);
  // The 2×2 Placement still spans two columns and two rows where it lands.
  const box = await frame("Tasks by User (top 50)").boundingBox();
  const single = await frame("Open tasks").boundingBox();
  expect(box?.width).toBeGreaterThan(1.8 * (single?.width ?? 0));
  await expect(dashboard.getByText("All changes saved.")).toBeVisible();
  expect(saves.at(-1)?.tabs[0].placements.map(({ id }) => id)).toEqual([
    "overview-tasks-by-user",
    "overview-open-tasks",
    "overview-tasks-done",
    "overview-overdue-tasks",
    "overview-task-feed",
    "overview-tasks-over-time",
    "overview-tasks-by-status",
    "overview-tasks-by-user-chart",
    "overview-open-tasks-by-age",
  ]);
});

test("a User drags a 1×1 Placement later, past 2×2 ones: what is shown is what is saved", async ({
  page,
}) => {
  const { dashboard, saves } = await openDashboard(page);

  await drag(
    page,
    dashboard.getByRole("button", { name: "Drag Open tasks" }),
    dashboard.getByRole("article", { name: "Tasks by status" })
  );

  // The Layout reflows under the pointer as it goes, so the exact place
  // depends on the path; past both 2×2 Placements, the rest in their order.
  await expect
    .poll(async () => (await titles(dashboard)).indexOf("Open tasks"))
    .toBeGreaterThan(4);
  const shown = await titles(dashboard);
  expect(shown.filter((title) => title !== "Open tasks")).toEqual([
    "Tasks done",
    "Overdue tasks",
    "Task feed",
    "Tasks by User (top 50)",
    "Tasks over time",
    "Tasks by status",
    "Open and done by User",
    "Task age",
  ]);
  await expect(dashboard.getByText("All changes saved.")).toBeVisible();
  const saved = saves.at(-1)?.tabs[0].placements.map(({ id }) => id);
  expect(saved).toEqual(shown.map((title) => OVERVIEW_IDS[title]));
  // Dragging is Edit mode's alone: Done takes the handles away, and the
  // Layout keeps the order.
  // The toolbar's Done, before the Done column of the Tasks by User table.
  await dashboard
    .getByRole("button", { name: "Done", exact: true })
    .first()
    .click();
  await expect(dashboard.getByRole("button", { name: /^Drag / })).toHaveCount(
    0
  );
  expect(await titles(dashboard)).toEqual(shown);
});

test("a User drags a Tab on the tab bar", async ({ page }) => {
  const { dashboard, saves } = await openDashboard(page);
  await dashboard.getByRole("button", { name: "Add tab" }).click();
  const bar = dashboard.getByRole("navigation", { name: "Tabs" });
  const tab = (name: string) => bar.getByRole("button", { name, exact: true });
  await expect(tab("Tab 2")).toBeVisible();

  await drag(
    page,
    bar.getByRole("button", { name: "Drag tab Tab 2" }),
    tab("Overview")
  );

  await expect
    .poll(() => bar.getByRole("listitem").allTextContents())
    .toEqual(["Tab 2", "Overview", "Add tab"]);
  await expect(dashboard.getByText("All changes saved.")).toBeVisible();
  expect(
    saves
      .at(-1)
      ?.tabs.map(({ id }) => id)
      .at(-1)
  ).toBe("overview");
});

test("a User drags a Placement by keyboard, best-effort, and focus stays on its handle", async ({
  page,
}) => {
  const { dashboard } = await openDashboard(page);
  const handle = dashboard.getByRole("button", { name: "Drag Open tasks" });

  await handle.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(400);
  await page.keyboard.press("Space");

  await expect
    .poll(() => titles(dashboard))
    .toEqual([
      "Tasks done",
      "Open tasks",
      "Overdue tasks",
      "Task feed",
      "Tasks by User (top 50)",
      "Tasks over time",
      "Tasks by status",
      "Open and done by User",
      "Task age",
    ]);
  await expect(
    dashboard.getByText("Moved Open tasks to position 2 of 9.")
  ).toBeAttached();
  await expect(handle).toBeFocused();
});
