import { expect, test } from "@playwright/test";

// The states page: each state the Frame draws, side by side. It stores
// nothing and needs no sign-in.

test("the states page shows every Frame state", async ({ page }) => {
  await page.goto("/states");
  const frame = (title: string) =>
    page
      .getByRole("region", { name: "Dashboard" })
      .getByRole("article", { name: title });

  await expect(frame("Ready").getByText("7", { exact: true })).toBeVisible();
  await expect(frame("Loading")).toHaveAttribute("aria-busy", "true");
  await expect(frame("Loading").getByText("Loading…")).toBeVisible();
  await expect(frame("Empty").getByText("No data to show.")).toBeVisible();
  await expect(
    frame("Error").getByText("This widget could not load.")
  ).toBeVisible();
  await expect(
    frame("Error").getByRole("button", { name: "Retry" })
  ).toBeVisible();

  // Stale: it loaded, then its refresh failed, and it keeps its last data.
  const stale = frame("Stale");
  await expect(stale.getByText("42", { exact: true })).toBeVisible();
  await stale.getByRole("button", { name: "Refresh Stale" }).click();
  await expect(
    stale.getByText("Could not refresh: this data may be out of date.")
  ).toBeVisible();
  await expect(stale.getByText("42", { exact: true })).toBeVisible();
});
