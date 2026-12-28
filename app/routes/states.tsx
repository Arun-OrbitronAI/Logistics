import {
  createMemoryAdapter,
  Dashboard,
} from "@arun-orbitronai/analytics-dashboard";
import "@arun-orbitronai/analytics-dashboard/styles.css";
import "@arun-orbitronai/analytics-dashboard/shadcn.css";
import { useState } from "react";
import { Link } from "react-router";
import { createStateWidgets } from "~/components/dashboard/state-widgets";
import { statesDocument } from "~/modules/dashboards";

// Every state the Frame draws, side by side: loading, empty, error, stale
// and ready. Nothing here is saved: the Dashboard document lives in memory.

export function meta() {
  return [{ title: "Widget states · Logistics" }];
}

export default function StatesPage() {
  const [widgets] = useState(createStateWidgets);
  const [adapter] = useState(() => createMemoryAdapter(statesDocument()));
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-8">
      <header className="flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold">Widget states</h1>
        <p className="text-sm text-muted-foreground">
          The Stale widget fails its first refresh, 5 seconds after it loads.{" "}
          <Link className="underline" to="/dashboard">
            Dashboard
          </Link>
        </p>
      </header>
      <Dashboard
        widgets={widgets}
        adapter={adapter}
        canAccessWidget={() => true}
      />
    </main>
  );
}
