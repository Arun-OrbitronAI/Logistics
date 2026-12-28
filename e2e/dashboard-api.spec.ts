import { expect, test } from "@playwright/test";
import { MAX_DOCUMENT_LENGTH } from "../app/modules/dashboards";

// The Dashboard resource route's refusals. None of them stores anything, so
// these run as the first seeded User, Ada, who has saved no Dashboard.

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button").first().click();
  await page.waitForURL("**/tasks");
});

test("the Dashboard resource route saves only with PUT", async ({ page }) => {
  const refused = await page.request.post("/api/dashboard", {
    data: { document: {}, expectedRevision: null },
  });
  expect(refused.status()).toBe(405);
  expect(await refused.json()).toEqual({ message: "Save with PUT." });
});

test("the Dashboard resource route refuses a body that is not a save", async ({
  page,
}) => {
  for (const data of [{ document: [] }, "not JSON"]) {
    const refused = await page.request.put("/api/dashboard", { data });
    expect(refused.status()).toBe(400);
    expect(await refused.json()).toEqual({ message: "Not a Dashboard save." });
  }
});

test("the Dashboard resource route refuses a document over the size limit", async ({
  page,
}) => {
  const { stored } = await (await page.request.get("/api/dashboard")).json();
  const refused = await page.request.put("/api/dashboard", {
    data: {
      document: { padding: "x".repeat(MAX_DOCUMENT_LENGTH) },
      expectedRevision: stored?.revision ?? null,
    },
  });
  expect(refused.status()).toBe(413);
  const after = await (await page.request.get("/api/dashboard")).json();
  expect(after.stored).toEqual(stored);
});

test("the Dashboard resource route refuses a save when signed out", async ({
  playwright,
  baseURL,
}) => {
  const signedOut = await playwright.request.newContext({ baseURL });
  const refused = await signedOut.put("/api/dashboard", {
    data: { document: {}, expectedRevision: null },
  });
  expect(refused.status()).toBe(401);
  await signedOut.dispose();
});
