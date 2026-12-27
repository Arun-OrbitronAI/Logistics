import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByRole("button").first().click();
  await page.waitForURL("**/tasks");
}

test("a signed-in User sees an empty Dashboard styled by the package", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");

  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(dashboard).toBeVisible();
  await expect(dashboard.getByText("No widgets yet.")).toBeVisible();
  // The package's own stylesheet reached the page: its tokens are defined
  // and its prefixed utilities apply inside the framework root.
  const border = await dashboard.evaluate((root) =>
    getComputedStyle(root).getPropertyValue("--ad-border")
  );
  expect(border).not.toBe("");
  await expect(dashboard.locator("> div")).toHaveCSS("border-style", "dashed");
});

test("a Product's layered rule overrides a token (ADR 0011)", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/dashboard");
  await page.addStyleTag({
    content: "@layer base { :root { --ad-border: rgb(255, 0, 0); } }",
  });

  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(dashboard.locator("> div")).toHaveCSS(
    "border-color",
    "rgb(255, 0, 0)"
  );
});

test("the Dashboard asks for sign-in first", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/login/);
});
