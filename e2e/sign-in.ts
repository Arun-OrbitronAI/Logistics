import type { Page } from "@playwright/test";

/**
 * Signs in as one of the seeded Users: Ada Admin (no Roles), Mo Member
 * (Operations), Sam Member (Operations and Finance) or Fay Member (Finance).
 */
export async function signIn(page: Page, name: string) {
  await page.goto("/login");
  await page.getByRole("button").filter({ hasText: name }).click();
  await page.waitForURL("**/tasks");
}
