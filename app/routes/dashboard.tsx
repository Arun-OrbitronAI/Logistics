import { Dashboard } from "@arun-orbitronai/analytics-dashboard";
import "@arun-orbitronai/analytics-dashboard/styles.css";
import "@arun-orbitronai/analytics-dashboard/shadcn.css";
import { useState } from "react";
import { Link } from "react-router";
import { hostWidgets } from "~/components/dashboard/host-widgets";
import { createFetchAdapter } from "~/modules/dashboards/client";
import { requireUser } from "~/lib/services.server";
import type { Route } from "./+types/dashboard";

export function meta() {
  return [{ title: "Dashboard · Logistics" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  return { name: user.name };
}

export default function DashboardPage({ loaderData }: Route.ComponentProps) {
  // The User's Dashboard document, kept by the dashboards module in SQLite.
  const [adapter] = useState(() => createFetchAdapter("/api/dashboard"));
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-8">
      <header className="flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {loaderData.name}.{" "}
          <Link className="underline" to="/tasks">
            Tasks
          </Link>
        </p>
      </header>
      {/* Every User may see every Widget until the host has Roles. */}
      <Dashboard
        widgets={hostWidgets}
        adapter={adapter}
        canAccessWidget={() => true}
      />
    </main>
  );
}
