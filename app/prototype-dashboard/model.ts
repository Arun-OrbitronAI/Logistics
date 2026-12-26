// PROTOTYPE, throwaway: wayfinder ticket "Prototype the dashboard interface" (#11).
// The in-memory Dashboard every variant shares. No persistence: autosave is faked.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type WidgetKind =
  "stat" | "line" | "bar" | "area" | "pie" | "table" | "capacity";

export type Widget = {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: WidgetKind;
  w: number;
  h: number;
  intervalSeconds: number;
};

export const WIDGETS: Widget[] = [
  {
    id: "on-time",
    name: "On-time deliveries",
    description: "Share delivered by the promised date",
    category: "Overview",
    kind: "stat",
    w: 1,
    h: 1,
    intervalSeconds: 60,
  },
  {
    id: "open-shipments",
    name: "Open shipments",
    description: "Shipments not yet delivered",
    category: "Overview",
    kind: "stat",
    w: 1,
    h: 1,
    intervalSeconds: 60,
  },
  {
    id: "late-shipments",
    name: "Late shipments",
    description: "Past their promised date",
    category: "Overview",
    kind: "stat",
    w: 1,
    h: 1,
    intervalSeconds: 60,
  },
  {
    id: "freight-spend",
    name: "Freight spend",
    description: "Spend this month against last",
    category: "Overview",
    kind: "stat",
    w: 1,
    h: 1,
    intervalSeconds: 300,
  },
  {
    id: "shipments-per-day",
    name: "Shipments per day",
    description: "Created and delivered, last 30 days",
    category: "Shipments",
    kind: "line",
    w: 2,
    h: 2,
    intervalSeconds: 120,
  },
  {
    id: "delivery-status",
    name: "Delivery status",
    description: "Open shipments by status",
    category: "Shipments",
    kind: "pie",
    w: 1,
    h: 2,
    intervalSeconds: 60,
  },
  {
    id: "delayed-shipments",
    name: "Delayed shipments",
    description: "Every late shipment, worst first",
    category: "Shipments",
    kind: "table",
    w: 3,
    h: 2,
    intervalSeconds: 60,
  },
  {
    id: "by-carrier",
    name: "Shipments by carrier",
    description: "Volume per carrier this week",
    category: "Carriers",
    kind: "bar",
    w: 2,
    h: 2,
    intervalSeconds: 300,
  },
  {
    id: "volume-by-mode",
    name: "Volume by mode",
    description: "Road, rail, sea and air, stacked",
    category: "Carriers",
    kind: "area",
    w: 2,
    h: 2,
    intervalSeconds: 300,
  },
  {
    id: "warehouse-capacity",
    name: "Warehouse capacity",
    description: "Product Widget: space used per site",
    category: "Warehouses",
    kind: "capacity",
    w: 2,
    h: 1,
    intervalSeconds: 600,
  },
];

export const widgetById = (id: string) =>
  WIDGETS.find((w) => w.id === id) ?? WIDGETS[0];

export type Placement = { id: string; widgetId: string };
export type Tab = {
  id: string;
  name: string;
  template: boolean;
  placements: Placement[];
};
export type Scenario =
  "returning" | "first-use" | "no-templates" | "templates-failed";
export type SaveStatus = "never" | "saving" | "saved";

let seq = 0;
const uid = (p: string) => `${p}-${++seq}`;
const tab = (name: string, widgetIds: string[], template = false): Tab => ({
  id: uid("tab"),
  name,
  template,
  placements: widgetIds.map((widgetId) => ({ id: uid("pl"), widgetId })),
});

const OPERATIONS = [
  "on-time",
  "open-shipments",
  "late-shipments",
  "freight-spend",
  "shipments-per-day",
  "delivery-status",
  "delayed-shipments",
];
const CARRIERS = [
  "by-carrier",
  "volume-by-mode",
  "warehouse-capacity",
  "delivery-status",
];

export function initialTabs(scenario: Scenario): Tab[] {
  if (scenario === "first-use")
    return [
      tab("Operations", OPERATIONS, true),
      tab("Carriers", CARRIERS, true),
    ];
  if (scenario === "no-templates") return [tab("Overview", [])];
  if (scenario === "templates-failed") return [];
  return [
    tab("My overview", [
      "late-shipments",
      "on-time",
      "shipments-per-day",
      "delivery-status",
      "by-carrier",
      "warehouse-capacity",
    ]),
    tab("Carriers", CARRIERS, true),
    tab("Exceptions", ["late-shipments", "delayed-shipments"]),
  ];
}

/** Moves an item in the visible list; hidden (revoked) Placements stay after the visible one that preceded them. */
function moveVisible(
  all: Placement[],
  visibleIds: Set<string>,
  from: number,
  to: number
): Placement[] {
  const visible = all.filter((p) => visibleIds.has(p.id));
  const [moved] = visible.splice(from, 1);
  visible.splice(to, 0, moved);
  const trailing = new Map<string | null, Placement[]>();
  let last: string | null = null;
  for (const p of all) {
    if (visibleIds.has(p.id)) last = p.id;
    else trailing.set(last, [...(trailing.get(last) ?? []), p]);
  }
  const out = [...(trailing.get(null) ?? [])];
  for (const p of visible) out.push(p, ...(trailing.get(p.id) ?? []));
  return out;
}

export function useDashboard(scenario: Scenario, revoked: Set<string>) {
  const [tabs, setTabs] = useState<Tab[]>(() => initialTabs(scenario));
  const [activeId, setActiveId] = useState<string | null>(
    () => tabs[0]?.id ?? null
  );
  const [save, setSave] = useState<SaveStatus>(
    scenario === "returning" ? "saved" : "never"
  );
  const [revision, setRevision] = useState(scenario === "returning" ? 7 : 0);
  const [failed, setFailed] = useState(scenario === "templates-failed");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const next = initialTabs(scenario);
    setTabs(next);
    setActiveId(next[0]?.id ?? null);
    setSave(scenario === "returning" ? "saved" : "never");
    setRevision(scenario === "returning" ? 7 : 0);
    setFailed(scenario === "templates-failed");
  }, [scenario]);

  const commit = useCallback(
    (change: (t: Tab[]) => Tab[], editedTabId?: string) => {
      setTabs((t) =>
        change(t).map((x) =>
          x.id === editedTabId ? { ...x, template: false } : x
        )
      );
      setSave("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setSave("saved");
        setRevision((r) => r + 1);
      }, 700);
    },
    []
  );

  const visible = useCallback(
    (t: Tab) => t.placements.filter((p) => !revoked.has(p.widgetId)),
    [revoked]
  );

  const actions = useMemo(
    () => ({
      select: (id: string) => setActiveId(id),
      createTab: (name: string) => {
        const t = tab(name || "Untitled", []);
        commit((all) => [...all, t]);
        setActiveId(t.id);
        return t.id;
      },
      renameTab: (id: string, name: string) =>
        commit(
          (all) =>
            all.map((t) => (t.id === id ? { ...t, name: name || t.name } : t)),
          id
        ),
      deleteTab: (id: string) => {
        commit((all) => all.filter((t) => t.id !== id));
        setActiveId((cur) =>
          cur === id ? (tabs.find((t) => t.id !== id)?.id ?? null) : cur
        );
      },
      moveTab: (from: number, to: number) =>
        commit((all) => {
          const next = [...all];
          const [m] = next.splice(from, 1);
          next.splice(Math.max(0, Math.min(to, next.length)), 0, m);
          return next;
        }),
      addPlacement: (tabId: string, widgetId: string) => {
        const p = { id: uid("pl"), widgetId };
        commit(
          (all) =>
            all.map((t) =>
              t.id === tabId ? { ...t, placements: [...t.placements, p] } : t
            ),
          tabId
        );
        return p.id;
      },
      removePlacement: (tabId: string, placementId: string) =>
        commit(
          (all) =>
            all.map((t) =>
              t.id === tabId
                ? {
                    ...t,
                    placements: t.placements.filter(
                      (p) => p.id !== placementId
                    ),
                  }
                : t
            ),
          tabId
        ),
      movePlacement: (tabId: string, from: number, to: number) =>
        commit(
          (all) =>
            all.map((t) => {
              if (t.id !== tabId) return t;
              const ids = new Set(visible(t).map((p) => p.id));
              const clamped = Math.max(0, Math.min(to, ids.size - 1));
              return {
                ...t,
                placements: moveVisible(t.placements, ids, from, clamped),
              };
            }),
          tabId
        ),
      retryTemplates: () => {
        setFailed(false);
        const next = initialTabs("first-use");
        setTabs(next);
        setActiveId(next[0]?.id ?? null);
      },
      useOtherVersion: () => {
        const next = initialTabs("returning");
        setTabs(next);
        setActiveId(next[0]?.id ?? null);
        setRevision((r) => r + 2);
        setSave("saved");
      },
    }),
    [commit, tabs, visible]
  );

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0] ?? null;
  return { tabs, active, save, revision, failed, visible, actions };
}

export type DashboardApi = ReturnType<typeof useDashboard>;
