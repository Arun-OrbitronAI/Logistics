// The framework's text in a Product's language (issue #33): `messages` gives
// each key as a string or a function, a key not given stays English, and
// `locale` names the language and formats times.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  createMemoryAdapter,
  Dashboard,
  type Messages,
} from "@arun-orbitronai/analytics-dashboard";
import { DashboardView } from "../src/dashboard";
import { DashboardSession } from "../src/session";
import { twoTabs } from "./editing";
import { advance, named, recordingAdapter, rename } from "./saving";
import {
  documentWith,
  rejectLatest,
  resolveLatest,
  settle,
  stubWidget,
} from "./stubs";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-27T10:00:00Z") });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Every key, in French: typed as `Messages`, so a new key must be added. */
const FRENCH: Messages = {
  dashboard: "Tableau de bord",
  loadingDashboard: "Chargement du tableau de bord…",
  dashboardLoadFailed: "Le tableau de bord n’a pas pu être chargé.",
  retry: "Réessayer",
  saving: "Enregistrement…",
  saved: "Modifications enregistrées.",
  saveRetrying: "Échec de l’enregistrement. Nouvel essai…",
  saveConflict: "Non enregistré : choisissez lequel garder.",
  retryNow: "Réessayer maintenant",
  newerRelease: "Enregistré par une version plus récente.",
  tabs: "Onglets",
  addTab: "Ajouter un onglet",
  newTabName: (count) => `Onglet ${count}`,
  tabSettings: "Réglages de l’onglet",
  tabName: "Nom de l’onglet",
  tabNameBlank: "Un nom d’onglet ne peut pas être vide.",
  rename: "Renommer",
  deleteTab: "Supprimer l’onglet",
  keepsOneTab: "Il reste toujours un onglet.",
  confirmDeleteTab: (tabName) => `Supprimer l’onglet « ${tabName} » ?`,
  deleteTabWarning: "L’onglet et ses widgets disparaissent.",
  delete: "Supprimer",
  cancel: "Annuler",
  customize: "Personnaliser",
  done: "Terminé",
  addWidgets: "Ajouter des widgets",
  noPlacements: "Aucun widget.",
  widgets: "Widgets disponibles",
  noWidgetsToAdd: "Aucun widget à ajouter.",
  addTo: "Ajouter à",
  add: "Ajouter",
  conflict: "Votre tableau de bord a changé ailleurs",
  savedElsewhere: "Il a été enregistré ailleurs.",
  deletedElsewhere: "Il a été supprimé ailleurs.",
  useStored: "Utiliser celui enregistré",
  keepMine: "Garder le mien",
  loadingPlacement: "Chargement…",
  placementFailed: "Ce widget n’a pas pu se charger.",
  noData: "Aucune donnée.",
  refresh: (title) => `Actualiser ${title}`,
  remove: (title) => `Retirer ${title}`,
  stale: "Données peut-être périmées.",
  updated: (time) => `Mis à jour à ${time}`,
};

const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const AT = new Date("2026-12-27T10:00:00Z");

describe("messages", () => {
  it("shows the Product's text, strings and functions, in the Dashboard", async () => {
    const revenue = stubWidget("revenue");
    const view = render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={createMemoryAdapter(twoTabs())}
        messages={FRENCH}
        locale="fr-FR"
      />
    );
    expect(screen.getByText("Chargement du tableau de bord…")).toBeTruthy();
    await settle();

    const dashboard = screen.getByRole("region", { name: "Tableau de bord" });
    expect(
      within(dashboard).getByRole("navigation", { name: "Onglets" })
    ).toBeTruthy();
    const article = screen.getByRole("article");
    expect(within(article).getByText("Chargement…")).toBeTruthy();
    await rejectLatest(revenue);
    expect(
      within(article).getByText("Ce widget n’a pas pu se charger.")
    ).toBeTruthy();
    fireEvent.click(within(article).getByRole("button", { name: "Réessayer" }));
    await resolveLatest(revenue, "42");
    expect(within(article).getByRole("time").textContent).toBe(
      `Mis à jour à ${new Intl.DateTimeFormat("fr-FR", { timeStyle: "short" }).format(AT)}`
    );
    fireEvent.click(button("Actualiser Title of revenue"));
    await rejectLatest(revenue);
    expect(
      within(article).getByText("Données peut-être périmées.")
    ).toBeTruthy();
    // axe schedules its own timers, which the fake clock would hold.
    vi.useRealTimers();
    expect((await axe(view.container)).violations).toEqual([]);
  });

  it("names a new Tab, and the Edit mode controls, in the Product's words", async () => {
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[stubWidget("revenue").widget]}
        adapter={createMemoryAdapter(documentWith())}
        messages={FRENCH}
      />
    );
    await settle();
    expect(screen.getByText("Aucun widget.")).toBeTruthy();

    click("Personnaliser");
    click("Ajouter un onglet");

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Onglet 2"
    );
    const settings = screen.getByRole("form", { name: "Réglages de l’onglet" });
    const field = within(settings).getByLabelText("Nom de l’onglet");
    expect(field.getAttribute("title")).toBe(
      "Un nom d’onglet ne peut pas être vide."
    );
    expect(
      within(settings).getByRole("button", { name: "Renommer" })
    ).toBeTruthy();
    click("Supprimer l’onglet");
    const confirm = screen.getByRole("alertdialog", {
      name: "Supprimer l’onglet « Onglet 2 » ?",
    });
    expect(
      within(confirm).getByText("L’onglet et ses widgets disparaissent.")
    ).toBeTruthy();
    fireEvent.click(within(confirm).getByRole("button", { name: "Supprimer" }));
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Overview"
    );
    expect(screen.getByText("Il reste toujours un onglet.")).toBeTruthy();

    click("Ajouter des widgets");
    const catalog = screen.getByRole("dialog", { name: "Ajouter des widgets" });
    expect(
      within(catalog).getByRole("group", { name: "Widgets disponibles" })
    ).toBeTruthy();
    expect(within(catalog).getByLabelText("Ajouter à")).toBeTruthy();
    fireEvent.click(within(catalog).getByLabelText("Title of revenue"));
    fireEvent.click(within(catalog).getByRole("button", { name: "Ajouter" }));
    expect(
      screen.getByRole("button", { name: "Retirer Title of revenue" })
    ).toBeTruthy();
    click("Terminé");
    expect(button("Personnaliser")).toBeTruthy();
  });

  it("offers no widgets, and cancels, in the Product's words", async () => {
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={createMemoryAdapter(documentWith())}
        messages={FRENCH}
      />
    );
    await settle();

    click("Personnaliser");
    click("Ajouter des widgets");
    expect(screen.getByText("Aucun widget à ajouter.")).toBeTruthy();
    click("Annuler");

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says how saving stands, and asks about a conflict, in the Product's words", async () => {
    const storage = recordingAdapter(named("Overview"));
    const session = new DashboardSession(storage.adapter);
    render(
      <DashboardView
        canAccessWidget={() => true}
        widgets={[]}
        session={session}
        messages={FRENCH}
      />
    );
    act(() => session.start());
    await settle();
    const status = () => screen.getByRole("status").textContent;

    act(() => session.edit(rename("Mine")));
    await advance(1000);
    expect(status()).toBe("Modifications enregistrées.");

    await storage.saveElsewhere(named("Theirs"));
    act(() => session.edit(rename("Mine again")));
    await advance(1000);
    const dialog = screen.getByRole("alertdialog", {
      name: "Votre tableau de bord a changé ailleurs",
    });
    expect(
      within(dialog).getByText("Il a été enregistré ailleurs.")
    ).toBeTruthy();
    expect(status()).toBe("Non enregistré : choisissez lequel garder.");
    expect(
      within(dialog).getByRole("button", { name: "Utiliser celui enregistré" })
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Garder le mien" })
    );
  });

  it("says a load failed, and a newer release saved it, in the Product's words", async () => {
    let fail = true;
    const newer = { ...documentWith(), schemaVersion: 2 };
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={{
          load: async () => {
            if (fail) throw new Error("Offline.");
            return { document: newer, revision: "1" };
          },
          save: async () => ({ revision: "2" }),
        }}
        messages={FRENCH}
      />
    );
    await settle();
    expect(
      screen.getByText("Le tableau de bord n’a pas pu être chargé.")
    ).toBeTruthy();

    fail = false;
    click("Réessayer");
    await settle();

    expect(screen.getByRole("note").textContent).toBe(
      "Enregistré par une version plus récente."
    );
  });

  it("keeps English for each key the Product does not give", async () => {
    const revenue = stubWidget("revenue");
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={createMemoryAdapter(documentWith("revenue"))}
        messages={{ customize: "Anpassen", refresh: undefined }}
      />
    );
    await settle();

    expect(button("Anpassen")).toBeTruthy();
    expect(button("Refresh Title of revenue")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Tabs" })).toBeTruthy();
  });
});

describe("locale", () => {
  it("is the Dashboard's language, and the format of its times", async () => {
    const revenue = stubWidget("revenue");
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={createMemoryAdapter(documentWith("revenue"))}
        locale="en-US"
      />
    );
    await settle();
    await resolveLatest(revenue, "42");

    const dashboard = screen.getByRole("region", { name: "Dashboard" });
    expect(dashboard.getAttribute("lang")).toBe("en-US");
    expect(screen.getByRole("time").textContent).toBe(
      `Updated ${new Intl.DateTimeFormat("en-US", { timeStyle: "short" }).format(AT)}`
    );
  });

  it("formats times for another locale once it changes", async () => {
    const revenue = stubWidget("revenue");
    const adapter = createMemoryAdapter(documentWith("revenue"));
    const view = render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={adapter}
        locale="en-US"
      />
    );
    await settle();
    await resolveLatest(revenue, "42");

    view.rerender(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={adapter}
        locale="de-DE"
      />
    );

    expect(screen.getByRole("time").textContent).toBe(
      `Updated ${new Intl.DateTimeFormat("de-DE", { timeStyle: "short" }).format(AT)}`
    );
    expect(
      screen.getByRole("region", { name: "Dashboard" }).getAttribute("lang")
    ).toBe("de-DE");
  });

  it("is left to the page when the Product gives none", async () => {
    render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={createMemoryAdapter(documentWith())}
      />
    );
    await settle();

    expect(
      screen.getByRole("region", { name: "Dashboard" }).hasAttribute("lang")
    ).toBe(false);
  });
});
