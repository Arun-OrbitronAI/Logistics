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
  await expect(frame("Open tasks").getByText("12")).toBeVisible();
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
