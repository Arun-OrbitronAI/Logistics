import { expect, test } from "@playwright/test";
import { signIn as signInAs } from "./sign-in";

// The host's Dashboard as Sam, a Member with both Roles, who sees every host
// Widget on two Template Tabs and never saves here. Roles, Templates and
// saving are in roles.spec.ts; the Frame's states in states.spec.ts.
const signIn = (page: Parameters<typeof signInAs>[0]) =>
  signInAs(page, "Sam Member");

test("a signed-in User sees a Tab of Widgets, each loading its own data", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");

  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(
    dashboard.getByRole("heading", { name: "Operations" })
  ).toBeVisible();
  const frame = (title: string) =>
    dashboard.getByRole("article", { name: title });
  await expect(
    frame("Open tasks").getByText("2", { exact: true })
  ).toBeVisible();
  await expect(frame("Tasks done").getByText("Updated")).toBeVisible();
  const board = frame("Task board");
  await expect(
    board.getByRole("region", { name: "Open" }).getByRole("listitem")
  ).toHaveText([
    "Plan the depot stocktakeSam Member",
    "Chase the missing delivery noteSam Member",
  ]);
  await expect(
    board.getByRole("region", { name: "Done" }).getByRole("listitem")
  ).toHaveCount(3);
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

  const last = page.getByRole("article", { name: "Tasks opened each week" });
  const chart = last.getByRole("img", { name: "Tasks opened each week" });
  await expect(
    page
      .getByRole("article", { name: "Open tasks" })
      .getByText("2", { exact: true })
  ).toBeVisible();
  await expect(last).toHaveAttribute("aria-busy", "true");
  await expect(chart).toHaveCount(0);

  await last.scrollIntoViewIfNeeded();
  await expect(chart).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(chart).toHaveCount(1);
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

  // The seed's figures, read through the Widget data resource route. A
  // Member's are their own (ADR 0018), so Sam's table has one row.
  await expect(
    dashboard
      .getByRole("article", { name: "Open tasks" })
      .getByText("2", { exact: true })
  ).toBeVisible();

  const table = dashboard.getByRole("table", { name: "Tasks by User" });
  await expect(table.getByRole("row").nth(1)).toHaveText("Sam Member23");

  const open = table.getByRole("columnheader", { name: "Open" });
  await open.getByRole("button").click();
  await expect(open).toHaveAttribute("aria-sort", /ascending|descending/);

  const filter = dashboard.getByRole("searchbox", { name: "Filter rows" });
  await filter.fill("mo");
  await expect(table.getByRole("row")).toHaveCount(1);
  await filter.fill("sam");
  await expect(table.getByRole("row")).toHaveCount(2);
});

test("Widget data counts only the tasks its User may see (ADR 0018)", async ({
  page,
}) => {
  const tasksByUser = async () =>
    (await (await page.request.get("/api/widgets/tasks-by-user")).json()).rows;

  const figure = async (widgetId: string) =>
    (await (await page.request.get(`/api/widgets/${widgetId}`)).json()).value;

  // An Admin: every User's tasks.
  await signInAs(page, "Ada Admin");
  expect(await figure("open-tasks")).toBe(6);
  expect(await figure("tasks-done")).toBe(7);

  // A Member: only their own.
  await page.context().clearCookies();
  await signIn(page);
  expect(await figure("open-tasks")).toBe(2);
  expect(await tasksByUser()).toEqual([
    { user: "Sam Member", open: 2, done: 3 },
  ]);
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

  for (const title of ["Tasks over time", "Tasks opened each week"]) {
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
  // A header row and the six weeks.
  await expect(table.getByRole("row")).toHaveCount(7);
  await expect(table.getByRole("row").first()).toHaveText("Week ofOpenedDone");
  await expect(frame.getByRole("img")).toHaveCount(0);
  // The Finance Template's charts, on its Tab.
  await dashboard.getByRole("button", { name: "Finance", exact: true }).click();
  for (const title of ["Tasks by status", "Open and done by User"]) {
    const chart = dashboard
      .getByRole("article", { name: title })
      .getByRole("img", { name: title });
    await expect(chart.locator(".recharts-surface").last()).toBeVisible();
  }
});

test("the Tab shown is bound to ?tab=, through links, reloads and Back", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard?tab=template:finance");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  const heading = dashboard.getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Finance");

  const tabs = dashboard.getByRole("navigation", { name: "Tabs" });
  await tabs.getByRole("button", { name: "Operations", exact: true }).click();
  await expect(page).toHaveURL(/[?&]tab=template(:|%3A)operations(&|$)/);
  await expect(heading).toHaveText("Operations");

  await page.reload();
  await expect(heading).toHaveText("Operations");

  await page.goBack();
  await expect(page).toHaveURL(/[?&]tab=template(:|%3A)finance(&|$)/);
  await expect(heading).toHaveText("Finance");
});

test("a ?tab= that names no Tab shows the first, and Back still leaves the page", async ({
  page,
}) => {
  await signIn(page);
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
