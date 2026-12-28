// The Move menus, the Drag handles and what a screen reader hears of them, in
// a Product's language (issue #33, ADR 0020).
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createMemoryAdapter,
  Dashboard,
  type DashboardDocument,
} from "@arun-orbitronai/analytics-dashboard";
import { layOutInARow, press, restoreLayout } from "./drag";
import { button, click, twoTabs } from "./editing";
import { FRENCH } from "./french";
import { documentWith, settle, stubWidget } from "./stubs";

beforeEach(layOutInARow);

afterEach(() => {
  cleanup();
  restoreLayout();
});

const announced = () =>
  document.querySelector("[aria-live='polite']")?.textContent;

const choices = (menu: string) =>
  [...screen.getByRole("list", { name: menu }).querySelectorAll("button")].map(
    (choice) => choice.textContent
  );

async function editInFrench(document: DashboardDocument) {
  render(
    <Dashboard
      canAccessWidget={() => true}
      widgets={["revenue", "orders"].map((id) => stubWidget(id).widget)}
      adapter={createMemoryAdapter(document)}
      messages={FRENCH}
    />
  );
  await settle();
  click("Personnaliser");
}

describe("messages of moves", () => {
  it("name a Placement's Move menu, its steps and where it went", async () => {
    await editInFrench(documentWith("revenue", "orders"));
    const menu = "Déplacer Title of revenue";
    expect(button(menu).textContent).toBe("Déplacer");

    click(menu);
    expect(choices(menu)).toEqual([
      "Avancer",
      "Reculer",
      "Mettre en premier",
      "Mettre en dernier",
    ]);
    click("Reculer");

    expect(announced()).toBe("Title of revenue : position 2 sur 2.");
  });

  it("name moving and copying a Placement to another Tab", async () => {
    await editInFrench(twoTabs());
    const copy = "Copier vers un onglet : Title of revenue";
    expect(button(copy).textContent).toBe("Copier vers un onglet");

    click(copy);
    click("Copier vers Orders");
    expect(announced()).toBe("Title of revenue copié vers Orders.");

    click("Déplacer Title of revenue");
    click("Déplacer vers Orders");
    expect(announced()).toBe("Title of revenue déplacé vers Orders.");
  });

  it("name a Tab's Move menu and where it went", async () => {
    await editInFrench(twoTabs());
    const menu = "Déplacer l’onglet Overview";
    expect(button(menu).textContent).toBe("Déplacer l’onglet");

    click(menu);
    click("Mettre en dernier");

    expect(announced()).toBe("Onglet Overview : position 2 sur 2.");
  });
});

describe("messages of drags", () => {
  it.each([
    ["Glisser Title of revenue", "Title of revenue"],
    ["Glisser l’onglet Overview", "Onglet Overview"],
  ])(
    "name the handle %s, picking up and putting back",
    async (handle, name) => {
      await editInFrench(twoTabs());
      await waitFor(() =>
        expect(document.querySelectorAll("[data-drag-ready]")).toHaveLength(2)
      );

      button(handle).focus();
      await press("Space");
      expect(announced()).toBe(`${name} saisi.`);
      await press("Escape");

      await waitFor(() => expect(announced()).toBe(`${name} remis en place.`));
    }
  );
});
