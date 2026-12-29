import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { signIn } from "./sign-in";

const dashboardOf = (page: Page) =>
  page.getByRole("region", { name: "Dashboard" });

/**
 * Keeps both windows' Dashboard document here, by compare-and-set as the host
 * does, so the delete does not reach the other tests' Sam.
 */
async function ownStorage(context: BrowserContext) {
  let stored: { document: unknown; revision: string } | null = null;
  await context.route("**/api/dashboard", async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { stored } });
    }
    const { document, expectedRevision } = route.request().postDataJSON();
    if (expectedRevision !== (stored?.revision ?? null)) {
      return route.fulfill({ status: 409, json: { stored } });
    }
    const revision = String(Number(stored?.revision ?? 0) + 1);
    stored = { document, revision };
    return route.fulfill({ json: { revision } });
  });
}

/** Playwright keeps every page focused, so coming back is said by hand. */
const comeBack = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("a Tab deleted in one window goes from the other when its User comes back", async ({
  page,
  context,
}) => {
  await ownStorage(context);
  await signIn(page, "Sam Member");
  await page.goto("/dashboard?tab=template:finance");
  const first = dashboardOf(page);
  await expect(first.getByRole("heading", { name: "Finance" })).toBeVisible();

  const other = await context.newPage();
  await other.goto("/dashboard?tab=template:finance");
  const second = dashboardOf(other);
  await second.getByRole("button", { name: "Customize" }).click();
  await second.getByRole("button", { name: "Delete tab" }).click();
  await other
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(second.getByText("All changes saved.")).toBeVisible();
  await expect(first.getByRole("button", { name: "Finance" })).toBeVisible();

  await comeBack(page);

  await expect(
    first.getByText("Updated from another window or device.")
  ).toBeVisible();
  await expect(first.getByRole("button", { name: "Finance" })).toHaveCount(0);
  await expect(
    first.getByRole("heading", { name: "Operations" })
  ).toBeVisible();
});
