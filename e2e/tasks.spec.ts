import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

type Router = {
  subscribe: (listener: (state: { errors: object | null }) => void) => void;
};

test("a blank Add right after a refused Delete does not crash the page", async ({
  page,
  context,
}) => {
  await signIn(page, "Sam Member");
  const remove = page.getByRole("button", { name: "Delete" }).first();
  await expect(remove).toBeVisible();
  // Fay signs in from another tab, so Sam's page now asks as Fay.
  await signIn(await context.newPage(), "Fay Member");

  const answers: number[] = [];
  page.on("response", (response) => {
    if (response.request().method() === "POST") answers.push(response.status());
  });
  // The click has to land after the router knows of the 403 and before React
  // has drawn the error page: a few milliseconds, so the router says when.
  await page.evaluate(() => {
    const { __reactRouterDataRouter: router } = window as unknown as {
      __reactRouterDataRouter: Router;
    };
    const add = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Add"
    );
    let clicked = false;
    router.subscribe(({ errors }) => {
      if (!errors || clicked) return;
      clicked = true;
      queueMicrotask(() => add?.click());
    });
  });
  await remove.click();

  await expect(page.getByText("Give the task a title.")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Fay Member's tasks" })
  ).toBeVisible();
  expect(answers).toEqual([403, 400]);
});
