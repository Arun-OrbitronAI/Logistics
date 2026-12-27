import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByRole("button").first().click();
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
    frame("Open tasks").getByText("12", { exact: true })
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
      .getByText("12", { exact: true })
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

  await expect(
    dashboard
      .getByRole("article", { name: "Open tasks" })
      .getByText("+3 since yesterday")
  ).toBeVisible();

  const table = dashboard.getByRole("table", { name: "Tasks by User" });
  const firstUser = table.getByRole("row").nth(1).getByRole("cell").first();
  await expect(firstUser).toHaveText("Ada Admin");

  await table.getByRole("button", { name: "Open" }).click();
  await table.getByRole("button", { name: "Open" }).click();
  await expect(firstUser).toHaveText("Mo Member");
  await expect(table.getByRole("cell", { name: "1,250" })).toBeVisible();

  await dashboard.getByRole("searchbox", { name: "Filter rows" }).fill("sam");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(firstUser).toHaveText("Sam Member");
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
