// PROTOTYPE, throwaway: wayfinder ticket "Prototype the dashboard interface" (#11).
// Three variants of the framework's interface on the home route, switchable via `?variant=A|B|C`,
// with a prototype-controls panel to force states, scenarios, theme and width.
import { useState } from "react";
import { useSearchParams } from "react-router";
import { PrototypeSwitcher } from "~/components/prototype-switcher";
import { cn } from "~/lib/utils";
import { ControlsContext, type Forced } from "./data";
import { useColumns } from "./dnd";
import { type Scenario, useDashboard, WIDGETS } from "./model";
import { PortalContext, StaleWriteDialog } from "./ui";
import * as A from "./variant-a";
import * as B from "./variant-b";
import * as C from "./variant-c";

const VARIANTS = {
  A: { name: A.name, View: A.VariantA },
  B: { name: B.name, View: B.VariantB },
  C: { name: C.name, View: C.VariantC },
};
const WIDTHS = {
  Full: "100%",
  "1440": "1440px",
  "1280": "1280px",
  "1024": "1024px",
  "768": "768px",
  "390": "390px",
};

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[] | Record<T, string>;
  onChange: (v: T) => void;
}) {
  const entries = Array.isArray(options)
    ? options.map((o) => [o, o])
    : Object.keys(options).map((k) => [k, k]);
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="text-white/60">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="rounded bg-white/10 px-1 py-0.5"
      >
        {entries.map(([k, v]) => (
          <option key={k} value={k} className="text-black">
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PrototypeDashboard() {
  const [params] = useSearchParams();
  const key = (params.get("variant") ?? "A") as keyof typeof VARIANTS;
  const variant = VARIANTS[key] ?? VARIANTS.A;
  const [scenario, setScenario] = useState<Scenario>("returning");
  const [forced, setForced] = useState<Forced>("natural");
  const [dark, setDark] = useState(false);
  const [width, setWidth] = useState<keyof typeof WIDTHS>("Full");
  const [revoked, setRevoked] = useState<Set<string>>(new Set());
  const [stale, setStale] = useState(false);
  const [dense, setDense] = useState(false);
  const [open, setOpen] = useState(true);
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const dash = useDashboard(scenario, revoked);
  const { ref, cols } = useColumns();
  const doc = dash.tabs.map((t) => ({
    tab: t.name,
    template: t.template || undefined,
    placements: t.placements.map((p) => p.widgetId),
  }));

  return (
    <ControlsContext.Provider value={{ forced, revoked }}>
      <div className={cn(dark && "dark")}>
        <div
          ref={setPortal}
          data-prototype-root
          className="bg-background text-foreground"
        >
          <PortalContext.Provider value={portal}>
            <div
              ref={ref}
              className={cn(
                "@container mx-auto px-6 py-5 pb-24",
                dense && "[&_.proto-grid]:grid-flow-row-dense"
              )}
              style={{ maxWidth: WIDTHS[width] }}
            >
              <variant.View key={`${key}-${scenario}`} dash={dash} />
            </div>
            <StaleWriteDialog
              open={stale}
              onOpenChange={setStale}
              onUseOther={dash.actions.useOtherVersion}
              onKeepMine={() => setStale(false)}
            />
          </PortalContext.Provider>
        </div>
      </div>

      <aside className="fixed bottom-4 left-4 z-[60] w-64 rounded-lg bg-zinc-900 p-3 text-xs text-white shadow-xl ring-1 ring-amber-400/60">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full justify-between font-semibold text-amber-300"
        >
          Prototype controls <span>{open ? "−" : "+"}</span>
        </button>
        {open && (
          <div className="mt-2 space-y-1.5">
            <Select
              label="Scenario"
              value={scenario}
              onChange={setScenario}
              options={
                [
                  "returning",
                  "first-use",
                  "no-templates",
                  "templates-failed",
                ] as const
              }
            />
            <Select
              label="Widget data"
              value={forced}
              onChange={setForced}
              options={
                ["natural", "mixed", "loading", "empty", "error"] as const
              }
            />
            <Select
              label="Width"
              value={width}
              onChange={setWidth}
              options={WIDTHS}
            />
            <label className="flex justify-between">
              <span className="text-white/60">Dark</span>
              <input
                type="checkbox"
                checked={dark}
                onChange={(e) => setDark(e.target.checked)}
              />
            </label>
            <label className="flex justify-between gap-2">
              <span className="text-white/60">Revoke "Delayed shipments"</span>
              <input
                type="checkbox"
                checked={revoked.has("delayed-shipments")}
                onChange={(e) =>
                  setRevoked(
                    new Set(e.target.checked ? ["delayed-shipments"] : [])
                  )
                }
              />
            </label>
            <label className="flex justify-between gap-2">
              <span className="text-white/60">
                Dense packing (breaks reading order)
              </span>
              <input
                type="checkbox"
                checked={dense}
                onChange={(e) => setDense(e.target.checked)}
              />
            </label>
            <button
              type="button"
              onClick={() => setStale(true)}
              className="w-full rounded bg-white/10 py-1 hover:bg-white/20"
            >
              Simulate a stale write
            </button>
            <div className="border-t border-white/10 pt-1.5 text-white/60">
              {cols} columns · save: {dash.save} · revision {dash.revision}
            </div>
            <pre className="max-h-48 overflow-auto rounded bg-black/40 p-1.5 text-[10px] leading-tight">
              {JSON.stringify(doc, null, 1)}
            </pre>
            <div className="text-white/40">
              {WIDGETS.length} Widgets registered
            </div>
          </div>
        )}
      </aside>
      <PrototypeSwitcher
        variants={Object.entries(VARIANTS).map(([k, v]) => ({
          key: k,
          name: v.name,
        }))}
      />
    </ControlsContext.Provider>
  );
}
