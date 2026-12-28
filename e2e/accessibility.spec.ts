import { createRequire } from "node:module";
import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./sign-in";

// Accessibility acceptance (issue #36) in a real browser. The package's
// vitest-axe tests run in jsdom, which lays nothing out, so axe there cannot
// measure colour contrast, target size or reflow. Here it can: axe runs on
// the Dashboard in each state a User reaches, light and dark, against WCAG
// 2.2 A and AA. Sam, who has both Roles, sees every Base Widget; nothing
// here edits, so Sam's Dashboard is never saved.

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Violation = { id: string; help: string; nodes: { html: string }[] };

/** axe's AA violations in the Dashboard, each as its rule and its elements. */
async function violations(page: Page, skip: string[] = []) {
  await page.addScriptTag({ path: AXE });
  const found = await page.evaluate(
    async ({ tags, skip }) => {
      const axe = (window as unknown as { axe: AxeRunner }).axe;
      const root = document.querySelector(".ad-root") ?? document;
      const rules = Object.fromEntries(
        skip.map((rule) => [rule, { enabled: false }])
      );
      const options = { runOnly: { type: "tag", values: tags }, rules };
      return (await axe.run(root, options)).violations;
    },
    { tags: AA, skip }
  );
  return found.map(({ id, help, nodes }) => ({
    rule: `${id}: ${help}`,
    elements: nodes.map(({ html }) => html.slice(0, 120)),
  }));
}

type AxeRunner = {
  run: (
    root: Element | Document,
    options: object
  ) => Promise<{ violations: Violation[] }>;
};

// An open Move menu floats over the Placements below it, as a menu does, and
// axe counts a control it partly covers as a target too small. The menu
// closes on Escape and the control is full size again, so with a menu open
// target size is left out; every other rule still runs.
const MENU_OPEN = ["target-size"];

// Tall enough that every Placement on a Tab is near the viewport and mounts.
test.use({ viewport: { width: 1280, height: 2400 } });

test("the states page has no AA violations in any Frame state", async ({
  page,
}) => {
  await page.goto("/states");
  const stale = page.getByRole("article", { name: "Stale" });
  await expect(stale.getByText("42", { exact: true })).toBeVisible();
  await stale.getByRole("button", { name: "Refresh Stale" }).click();
  await expect(stale.getByText(/Could not refresh/)).toBeVisible();

  expect(await violations(page)).toEqual([]);
});

for (const theme of ["light", "dark"] as const) {
  test(`the Dashboard has no AA violations, viewing and in Edit mode, ${theme}`, async ({
    page,
  }) => {
    await signIn(page, "Sam Member");
    await page.goto("/dashboard");
    if (theme === "dark") {
      await page.evaluate(() => document.documentElement.classList.add("dark"));
    }
    const dashboard = page.getByRole("region", { name: "Dashboard" });
    const charts = dashboard.locator(".recharts-surface");
    await expect(charts.first()).toBeVisible();
    expect(await violations(page)).toEqual([]);

    // A chart as a table, and a DataTable sorted and filtered to nothing.
    await dashboard.getByRole("button", { name: "Show table" }).first().click();
    const lanes = dashboard.getByRole("table", { name: "Tasks by User" });
    await lanes
      .getByRole("columnheader", { name: "Open" })
      .getByRole("button")
      .click();
    await dashboard
      .getByRole("searchbox", { name: "Filter rows" })
      .fill("nobody");
    expect(await violations(page)).toEqual([]);

    // Each Template Tab's Widgets, the Finance Tab's DonutChart among them.
    await dashboard
      .getByRole("button", { name: "Finance", exact: true })
      .click();
    await expect(charts.first()).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await dashboard.getByRole("button", { name: "Customize" }).click();
    expect(await violations(page)).toEqual([]);

    await dashboard.getByRole("button", { name: /^Move tab / }).click();
    expect(await violations(page, MENU_OPEN)).toEqual([]);
    await page.keyboard.press("Escape");

    await dashboard
      .getByRole("button", { name: /^Move / })
      .nth(1)
      .click();
    expect(await violations(page, MENU_OPEN)).toEqual([]);
    await page.keyboard.press("Escape");

    await dashboard.getByRole("button", { name: "Add widgets" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await dashboard.getByRole("button", { name: "Delete tab" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole("button", { name: "Cancel" }).click();
  });
}

// WCAG 1.4.10: at 320 CSS pixels wide (a 1280-pixel window at 400% zoom) the
// Dashboard reflows to one column and scrolls only down, in Edit mode too.
test("the Dashboard reflows at 320 pixels wide, with no sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 2400 });
  await signIn(page, "Sam Member");
  await page.goto("/dashboard");
  const dashboard = page.getByRole("region", { name: "Dashboard" });
  await expect(dashboard.locator(".recharts-surface").first()).toBeVisible();
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);

  expect(await width()).toBe(320);
  await dashboard.getByRole("button", { name: "Customize" }).click();
  expect(await width()).toBe(320);
});
