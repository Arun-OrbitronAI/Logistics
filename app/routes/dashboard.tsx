import { Dashboard } from "@arun-orbitronai/analytics-dashboard";
import "@arun-orbitronai/analytics-dashboard/styles.css";
import "@arun-orbitronai/analytics-dashboard/shadcn.css";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { hostWidgets } from "~/components/dashboard/host-widgets";
import {
  activeTabFrom,
  canAccessWidget,
  templatesFor,
  withActiveTab,
} from "~/modules/dashboards";
import { createFetchAdapter } from "~/modules/dashboards/client";
import { requireUser, roleStore } from "~/lib/services.server";
import type { Route } from "./+types/dashboard";

export function meta() {
  return [{ title: "Dashboard · Logistics" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const { searchParams } = new URL(request.url);
  return {
    name: user.name,
    roles: roleStore.rolesOf(user.id),
    activeTabId: activeTabFrom(searchParams),
  };
}

export default function DashboardPage({ loaderData }: Route.ComponentProps) {
  const { name, roles, activeTabId } = loaderData;
  // The User's Dashboard document, kept by the dashboards module in SQLite.
  const [adapter] = useState(() => createFetchAdapter("/api/dashboard"));
  // The Tab shown is bound to ?tab=, so a link or a reload opens it (ADR 0021).
  const [, setSearch] = useSearchParams();
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-8">
      <header className="flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {name}.{" "}
          <Link className="underline" to="/tasks">
            Tasks
          </Link>{" "}
          <Link className="underline" to="/states">
            Widget states
          </Link>
        </p>
      </header>
      {/* The User's Roles decide their Catalog and Templates. */}
      <Dashboard
        widgets={hostWidgets}
        adapter={adapter}
        canAccessWidget={(widgetId) => canAccessWidget(roles, widgetId)}
        loadTemplates={async () => templatesFor(roles)}
        activeTabId={activeTabId}
        onActiveTabChange={(tabId) =>
          setSearch((search) => withActiveTab(search, tabId))
        }
      />
    </main>
  );
}
