import { expect, type Page, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import {
  dashboardLoadFailed,
  failedFrames,
  isHostDashboard,
  saveConflicted,
  tabBarIsWhole,
  tabBars,
} from "../scripts/explore/observations";
import { signIn } from "./sign-in";

// Bombadil's properties (scripts/explore/spec.ts) read the page through
// `observations.ts`, by the framework's markup and words. Its unit tests build
// that markup by hand; these read the host's own pages, so a change to the
// framework's markup or words fails here instead of quietly passing every
// property.

/** The page as it is drawn now, parsed for the readers. */
async function drawn(page: Page): Promise<Document> {
  return new JSDOM(await page.content()).window.document;
}

test("the readers find the failures the states page shows on purpose", async ({
  page,
}) => {
  await page.goto("/states");
  const stale = page
    .getByRole("region", { name: "Dashboard" })
    .getByRole("article", { name: "Stale" });
  await stale.getByRole("button", { name: "Refresh Stale" }).click();
  await expect(
    stale.getByText("Could not refresh: this data may be out of date.")
  ).toBeVisible();

  const document = await drawn(page);
  expect(failedFrames(document)).toEqual(["Error", "Stale"]);
  expect(isHostDashboard(document)).toBe(false);
});

test("the readers find the host's Dashboard whole", async ({ page }) => {
  await signIn(page, "Sam Member");
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(
    dashboard
      .getByRole("article", { name: "Open tasks" })
      .getByText("2", { exact: true })
  ).toBeVisible();

  const document = await drawn(page);
  expect(isHostDashboard(document)).toBe(true);
  const bars = tabBars(document);
  expect(bars).toHaveLength(1);
  expect(bars.every(tabBarIsWhole)).toBe(true);
  expect(failedFrames(document)).toEqual([]);
  expect(dashboardLoadFailed(document)).toBe(false);
  expect(saveConflicted(document)).toBe(false);
});

test("the readers find the tab bar whole while the shown Tab is dragged", async ({
  page,
}) => {
  await signIn(page, "Sam Member");
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await dashboard.getByRole("button", { name: "Customize" }).click();
  await expect(dashboard.locator("[data-drag-ready]")).toHaveCount(2);

  await dashboard.getByRole("button", { name: "Drag tab Operations" }).hover();
  await page.mouse.down();
  // dnd-kit's inert copy of the Tab is on the page: the drag has started.
  await expect(dashboard.locator("nav li[inert]")).toHaveCount(1);

  expect(tabBars(await drawn(page))).toEqual([{ tabs: 2, shown: 1 }]);
  // Put back, so nothing is saved.
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("the readers find a Dashboard that could not load", async ({ page }) => {
  await signIn(page, "Sam Member");
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ status: 500, json: { message: "Down." } })
  );
  await page.goto("/dashboard");
  await expect(
    page
      .getByRole("region", { name: "Dashboard" })
      .getByText("Your Dashboard could not be loaded.")
  ).toBeVisible();

  expect(dashboardLoadFailed(await drawn(page))).toBe(true);
});
