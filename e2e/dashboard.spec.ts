import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page, name?: string) {
  await page.goto("/login");
  const buttons = page.getByRole("button");
  await (name ? buttons.filter({ hasText: name }) : buttons.first()).click();
  await page.waitForURL("**/tasks");
}

test("a signed-in User sees a Tab of Widgets, each loading its own data", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");

  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(
    dashboard.getByRole("heading", { name: "Overview" })
  ).toBeVisible();
  const frame = (title: string) =>
    dashboard.getByRole("article", { name: title });
  await expect(
    frame("Open tasks").getByText("3", { exact: true })
  ).toBeVisible();
  await expect(
    frame("Overdue tasks").getByText("No data to show.")
  ).toBeVisible();
  await expect(
    frame("Task feed").getByText("This widget could not load.")
  ).toBeVisible();
  await expect(frame("Tasks done").getByText("Updated")).toBeVisible();
  // The package's own stylesheet reached the page: its tokens are defined
  // and its prefixed utilities apply inside the framework root.
  const border = await dashboard.evaluate((root) =>
    getComputedStyle(root).getPropertyValue("--ad-border")
  );
  expect(border).not.toBe("");
  await expect(frame("Open tasks")).toHaveCSS("border-style", "solid");
});

test("a Product's layered rule overrides a token (ADR 0011)", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  await page.addStyleTag({
    content: "@layer base { :root { --ad-border: rgb(255, 0, 0); } }",
  });

  const frame = page.getByRole("article", { name: "Open tasks" });
  await expect(frame).toHaveCSS("border-color", "rgb(255, 0, 0)");
});

test("the Layout reflows to 4, 3, 2 and 1 columns by its width", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  const layout = page
    .getByRole("region", { name: "Dashboard" })
    .locator(".ad-layout");
  const columns = () =>
    layout.evaluate(
      (grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length
    );

  for (const [width, expected] of [
    [1440, 4],
    [1100, 3],
    [800, 2],
    [500, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(columns).toBe(expected);
  }
});

test("a Placement far below the fold loads only when scrolled near", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 300 });
  await signIn(page);
  await page.goto("/dashboard");

  const feed = page.getByRole("article", { name: "Task feed" });
  await expect(
    page
      .getByRole("article", { name: "Open tasks" })
      .getByText("3", { exact: true })
  ).toBeVisible();
  await expect(feed).toHaveAttribute("aria-busy", "true");
  await expect(feed.getByText("This widget could not load.")).toHaveCount(0);

  await feed.scrollIntoViewIfNeeded();
  await expect(feed.getByText("This widget could not load.")).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(feed.getByText("This widget could not load.")).toHaveCount(1);
});

test("the Dashboard asks for sign-in first", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/login/);
});

test("the host's shadcn variables theme the Frame, dark under .dark (shadcn.css)", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  const frame = page.getByRole("article", { name: "Open tasks" });

  await page.addStyleTag({ content: ":root { --card: rgb(1, 2, 3); }" });
  await expect(frame).toHaveCSS("background-color", "rgb(1, 2, 3)");

  // A `.dark` below the root: the Frame re-reads the host's dark --card.
  await page.addStyleTag({ content: ".dark { --card: rgb(4, 5, 6); }" });
  await page.locator("main").evaluate((main) => main.classList.add("dark"));
  await expect(frame).toHaveCSS("background-color", "rgb(4, 5, 6)");
});

test("the Base Widgets show the Product's data: a StatCard, and a DataTable to sort and filter", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });

  // The seed's figures, read through the Widget data resource route.
  await expect(
    dashboard
      .getByRole("article", { name: "Open tasks" })
      .getByText("3", { exact: true })
  ).toBeVisible();

  const table = dashboard.getByRole("table", { name: "Tasks by User" });
  const firstUser = table.getByRole("row").nth(1).getByRole("cell").first();
  await expect(firstUser).toHaveText("Mo Member");

  await table.getByRole("button", { name: "Open" }).click();
  await expect(firstUser).toHaveText("Ada Admin");

  await dashboard.getByRole("searchbox", { name: "Filter rows" }).fill("mo");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(firstUser).toHaveText("Mo Member");
});

test("a User's Dashboard document is kept in SQLite, across reloads", async ({
  page,
}) => {
  // Mo, not the first User the other tests sign in as: this test saves.
  await signIn(page, "Mo Member");
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(
    dashboard.getByRole("heading", { name: "Overview" })
  ).toBeVisible();

  // Save as the page's adapter does: the document, by its Revision.
  const { stored } = await (await page.request.get("/api/dashboard")).json();
  const document = structuredClone(stored.document);
  document.tabs[0].name = "My week";
  document.tabs[0].placements = document.tabs[0].placements.slice(0, 1);
  const saved = await page.request.put("/api/dashboard", {
    data: { document, expectedRevision: stored.revision },
  });
  expect(saved.status()).toBe(200);
  const { revision } = await saved.json();
  expect(revision).not.toBe(stored.revision);

  await page.reload();
  await expect(
    dashboard.getByRole("heading", { name: "My week" })
  ).toBeVisible();
  await expect(dashboard.getByRole("article")).toHaveCount(1);
  await expect(
    dashboard
      .getByRole("article", { name: "Open tasks" })
      .getByText("3", { exact: true })
  ).toBeVisible();

  // A save from the older Revision is refused, with what is stored now.
  const stale = await page.request.put("/api/dashboard", {
    data: { document: stored.document, expectedRevision: stored.revision },
  });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({
    stored: { document, revision },
  });
});

test("Widget data counts only the tasks its User may see (ADR 0018)", async ({
  page,
}) => {
  const tasksByUser = async () =>
    (await (await page.request.get("/api/widgets/tasks-by-user")).json()).rows;

  // An Admin: every User.
  await signIn(page, "Ada Admin");
  expect(await tasksByUser()).toEqual([
    { user: "Mo Member", open: 3, done: 0 },
    { user: "Ada Admin", open: 0, done: 1 },
  ]);
  expect(
    await (await page.request.get("/api/widgets/open-tasks")).json()
  ).toEqual({ value: 3 });

  // A Member: only their own.
  await page.context().clearCookies();
  await signIn(page, "Mo Member");
  expect(await tasksByUser()).toEqual([
    { user: "Mo Member", open: 3, done: 0 },
  ]);
  expect(
    await (await page.request.get("/api/widgets/tasks-done")).json()
  ).toEqual({ value: 0 });
});

test("the resource routes answer 401, not the sign-in page, when signed out", async ({
  request,
}) => {
  expect((await request.get("/api/dashboard")).status()).toBe(401);
  expect((await request.get("/api/widgets/open-tasks")).status()).toBe(401);
});

test("each chart Base Widget draws in the browser, labelled, with its values one toggle away", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });

  for (const title of [
    "Tasks over time",
    "Tasks by status",
    "Open and done by User",
    "Task age",
  ]) {
    const frame = dashboard.getByRole("article", { name: title });
    await frame.scrollIntoViewIfNeeded();
    const chart = frame.getByRole("img", { name: title });
    await expect(chart).toBeVisible();
    // Recharts measured its container and drew its marks in the tokens.
    await expect(chart.locator(".recharts-surface").last()).toBeVisible();
    const box = await chart.boundingBox();
    expect(box?.height).toBeGreaterThan(100);
  }

  const frame = dashboard.getByRole("article", { name: "Tasks over time" });
  await frame.getByRole("button", { name: "Show table" }).click();
  const table = frame.getByRole("table", { name: "Tasks over time" });
  await expect(table.getByRole("row")).toHaveCount(6);
  await expect(table.getByRole("row").first()).toHaveText("WeekOpenedDone");
  await expect(frame.getByRole("img")).toHaveCount(0);
});

test("the Tab shown is bound to ?tab=, through links, reloads and Back", async ({
  page,
}) => {
  // Mo, as the persistence test: this test saves a second Tab.
  await signIn(page, "Mo Member");
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  const heading = dashboard.getByRole("heading", { level: 2 });
  await expect(heading).toBeVisible();

  const { stored } = await (await page.request.get("/api/dashboard")).json();
  const document = structuredClone(stored.document);
  const first = document.tabs[0];
  if (!document.tabs.some((tab: { id: string }) => tab.id === "later")) {
    document.tabs.push({
      ...first,
      id: "later",
      name: "Later",
      placements: [],
    });
    const saved = await page.request.put("/api/dashboard", {
      data: { document, expectedRevision: stored.revision },
    });
    expect(saved.status()).toBe(200);
  }

  await page.goto("/dashboard?tab=later");
  await expect(heading).toHaveText("Later");

  const tabs = dashboard.getByRole("navigation", { name: "Tabs" });
  await tabs.getByRole("button", { name: first.name }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]tab=${first.id}(&|$)`));
  await expect(heading).toHaveText(first.name);

  await page.reload();
  await expect(heading).toHaveText(first.name);

  await page.goBack();
  await expect(page).toHaveURL(/[?&]tab=later(&|$)/);
  await expect(heading).toHaveText("Later");
});

test("a ?tab= that names no Tab shows the first, and Back still leaves the page", async ({
  page,
}) => {
  await signIn(page, "Mo Member");
  await page.goto("/dashboard?tab=no-such-tab");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  const tabs = dashboard.getByRole("navigation", { name: "Tabs" });
  const first = await tabs.getByRole("button").first().textContent();

  await expect(dashboard.getByRole("heading", { level: 2 })).toHaveText(
    first as string
  );
  await expect(page).toHaveURL(/[?&]tab=no-such-tab$/);

  await page.goBack();
  await expect(page).not.toHaveURL(/dashboard/);
});
