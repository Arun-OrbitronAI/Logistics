// PROTOTYPE, throwaway. Variant C, "Side rail": Tabs are a vertical list (a select when narrow),
// Template Tabs wear a badge until edited, frames drag by their header and keep status and actions
// in a footer, and the Catalog is a large multi-select dialog that can add to any Tab.
import {
  Check,
  GripVertical,
  MoreHorizontal,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { clockTime, everyLabel, usePlacementData } from "./data";
import { GRID, SortableList, spanClass, useSortableItem } from "./dnd";
import {
  type DashboardApi,
  type Placement,
  type Tab,
  WIDGETS,
  widgetById,
} from "./model";
import {
  Confirm,
  DashboardError,
  FrameBody,
  Menu,
  Modal,
  moveItems,
  saveLabel,
} from "./ui";

export const name = "Side rail";

function NameDialog({
  open,
  onOpenChange,
  title,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  initial: string;
  onSave: (n: string) => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      className="w-[400px]"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(String(new FormData(e.currentTarget).get("name")).trim());
          onOpenChange(false);
        }}
        className="space-y-4"
      >
        {/* biome-ignore lint/a11y/noAutofocus: prototype */}
        <input
          name="name"
          aria-label="Tab name"
          autoFocus
          required
          defaultValue={initial}
          className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
        />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm">
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RailTab({
  tab,
  index,
  dash,
}: {
  tab: Tab;
  index: number;
  dash: DashboardApi;
}) {
  const active = dash.active?.id === tab.id;
  const { ref, handleRef, isDragging } = useSortableItem(
    tab.id,
    index,
    tab.name
  );
  const [rename, setRename] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <div
      ref={ref}
      className={cn(
        "group flex items-center rounded-md",
        active ? "bg-accent" : "hover:bg-accent/60",
        isDragging && "opacity-60"
      )}
    >
      <button
        ref={handleRef}
        type="button"
        aria-label={`Move the ${tab.name} tab`}
        className="cursor-grab p-1 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
      >
        <GripVertical className="size-3.5" />
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        onClick={() => dash.actions.select(tab.id)}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left text-sm",
          active && "font-medium"
        )}
      >
        <span className="truncate">{tab.name}</span>
        {tab.template && (
          <span className="rounded border px-1 text-[10px] font-normal text-muted-foreground">
            Template
          </span>
        )}
      </button>
      <Menu
        trigger={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`${tab.name} tab menu`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
          >
            <MoreHorizontal />
          </Button>
        }
        items={[
          { label: "Rename…", onSelect: () => setRename(true) },
          ...moveItems(
            index,
            dash.tabs.length,
            (to) => dash.actions.moveTab(index, to),
            { back: "up", fwd: "down" }
          ),
          "separator",
          {
            label: "Delete…",
            destructive: true,
            disabled: dash.tabs.length === 1,
            onSelect: () => setConfirm(true),
          },
        ]}
      />
      <NameDialog
        open={rename}
        onOpenChange={setRename}
        title="Rename tab"
        initial={tab.name}
        onSave={(n) => dash.actions.renameTab(tab.id, n)}
      />
      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        destructive
        title={`Delete the ${tab.name} tab?`}
        body={`Its ${tab.placements.length} widgets go with it. This can't be undone.`}
        confirm="Delete tab"
        onConfirm={() => dash.actions.deleteTab(tab.id)}
      />
    </div>
  );
}

function PlacementC({
  p,
  index,
  total,
  tab,
  dash,
}: {
  p: Placement;
  index: number;
  total: number;
  tab: Tab;
  dash: DashboardApi;
}) {
  const widget = widgetById(p.widgetId);
  const data = usePlacementData(p.id, index);
  const { ref, handleRef, isDragging } = useSortableItem(
    p.id,
    index,
    widget.name
  );
  const others = dash.tabs.filter((t) => t.id !== tab.id);
  return (
    <section
      ref={ref}
      aria-label={widget.name}
      className={cn(
        "@container flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground",
        spanClass(widget.w, widget.h),
        isDragging && "z-10 shadow-xl ring-2 ring-ring"
      )}
    >
      <header
        ref={handleRef}
        className="cursor-grab border-b px-3 py-2 active:cursor-grabbing"
      >
        <h3 className="truncate text-sm font-medium">{widget.name}</h3>
      </header>
      <div className="min-h-0 flex-1 p-3">
        <FrameBody widget={widget} data={data} />
      </div>
      <footer
        className={cn(
          "flex items-center gap-1 border-t px-3 py-1 text-[11px]",
          data.refreshFailed
            ? "bg-destructive/5 text-destructive"
            : "text-muted-foreground"
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          {data.refreshFailed
            ? `Couldn't refresh · showing ${clockTime(data.lastUpdated)}`
            : data.refreshing
              ? "Refreshing…"
              : `${clockTime(data.lastUpdated)} · ${everyLabel(widget.intervalSeconds)}`}
        </span>
        {data.refreshFailed && (
          <button
            type="button"
            onClick={data.refresh}
            className="font-medium hover:underline"
          >
            Retry
          </button>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Refresh ${widget.name}`}
          onClick={data.refresh}
        >
          <RefreshCw className={cn(data.refreshing && "animate-spin")} />
        </Button>
        <Menu
          trigger={
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`${widget.name} menu`}
            >
              <MoreHorizontal />
            </Button>
          }
          items={[
            ...moveItems(index, total, (to) =>
              dash.actions.movePlacement(tab.id, index, to)
            ),
            ...(others.length
              ? [
                  {
                    label: "Copy to tab",
                    items: others.map((t) => ({
                      label: t.name,
                      onSelect: () =>
                        dash.actions.addPlacement(t.id, p.widgetId),
                    })),
                  },
                ]
              : []),
            "separator",
            {
              label: "Remove",
              destructive: true,
              onSelect: () => dash.actions.removePlacement(tab.id, p.id),
            },
          ]}
        />
      </footer>
    </section>
  );
}

function CatalogC({
  open,
  onOpenChange,
  dash,
  tab,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dash: DashboardApi;
  tab: Tab;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [category, setCategory] = useState("All");
  const [target, setTarget] = useState(tab.id);
  const permitted = WIDGETS.filter(
    (w) =>
      dash.visible({ ...tab, placements: [{ id: "x", widgetId: w.id }] }).length
  );
  const categories = ["All", ...new Set(permitted.map((w) => w.category))];
  const shown = permitted.filter(
    (w) => category === "All" || w.category === category
  );
  const close = (o: boolean) => {
    onOpenChange(o);
    setPicked([]);
    setTarget(tab.id);
  };
  return (
    <Modal
      open={open}
      onOpenChange={close}
      title="Catalog"
      description="Pick one or more widgets."
      className="w-[880px]"
    >
      <div className="flex min-h-0 flex-1 gap-4">
        <nav className="hidden w-36 shrink-0 flex-col gap-0.5 @[600px]:flex sm:flex">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-md px-2 py-1 text-left text-sm",
                category === c
                  ? "bg-accent font-medium"
                  : "text-muted-foreground hover:bg-accent/60"
              )}
            >
              {c}
            </button>
          ))}
        </nav>
        <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {shown.map((w) => {
            const on = picked.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setPicked((p) =>
                    on ? p.filter((x) => x !== w.id) : [...p, w.id]
                  )
                }
                className={cn(
                  "relative flex flex-col gap-2 rounded-lg border p-3 text-left hover:bg-accent/50",
                  on && "border-foreground ring-1 ring-foreground"
                )}
              >
                <div className="grid h-14 grid-cols-4 grid-rows-2 gap-0.5 rounded bg-muted p-1">
                  <div
                    className="rounded-sm"
                    style={{
                      gridColumn: `span ${w.w}`,
                      gridRow: `span ${Math.min(w.h, 2)}`,
                      background: "var(--chart-2)",
                      opacity: 0.6,
                    }}
                  />
                </div>
                <span className="text-sm font-medium">{w.name}</span>
                <span className="text-xs text-muted-foreground">
                  {w.description}
                </span>
                {on && <Check className="absolute top-2 right-2 size-4" />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 border-t pt-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Add to
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="h-8 rounded-md border bg-transparent px-2 text-foreground"
          >
            {dash.tabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <Button
          size="sm"
          disabled={!picked.length}
          onClick={() => {
            for (const id of picked) dash.actions.addPlacement(target, id);
            dash.actions.select(target);
            close(false);
          }}
        >
          {picked.length
            ? `Add ${picked.length} widget${picked.length > 1 ? "s" : ""}`
            : "Add"}
        </Button>
      </div>
    </Modal>
  );
}

export function VariantC({ dash }: { dash: DashboardApi }) {
  const [catalog, setCatalog] = useState(false);
  const [creating, setCreating] = useState(false);
  if (dash.failed)
    return <DashboardError onRetry={dash.actions.retryTemplates} />;
  const tab = dash.active;
  if (!tab) return null;
  const placements = dash.visible(tab);
  return (
    <div className="flex gap-6">
      <aside className="hidden w-52 shrink-0 flex-col gap-2 @[800px]:flex">
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Dashboard tabs"
          className="flex flex-col gap-0.5"
        >
          <SortableList
            total={dash.tabs.length}
            noun="tab"
            onMove={dash.actions.moveTab}
          >
            {dash.tabs.map((t, i) => (
              <RailTab key={t.id} tab={t} index={i} dash={dash} />
            ))}
          </SortableList>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start text-muted-foreground"
          onClick={() => setCreating(true)}
        >
          <Plus /> New tab
        </Button>
        <span className="px-2 text-xs text-muted-foreground" aria-live="polite">
          {saveLabel(dash.save)}
        </span>
      </aside>
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex items-center gap-3">
          <select
            aria-label="Tab"
            value={tab.id}
            onChange={(e) => dash.actions.select(e.target.value)}
            className="h-9 rounded-md border bg-transparent px-2 text-sm @[800px]:hidden"
          >
            {dash.tabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <h2 className="hidden flex-1 text-xl font-semibold @[800px]:block">
            {tab.name}
          </h2>
          <span className="flex-1 @[800px]:hidden" />
          <Button size="sm" onClick={() => setCatalog(true)}>
            <Plus /> Add widgets
          </Button>
        </div>
        <div role="tabpanel" aria-label={tab.name} className={GRID}>
          {placements.length === 0 ? (
            <button
              type="button"
              onClick={() => setCatalog(true)}
              className="col-span-full row-span-2 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:bg-accent/50"
            >
              <Plus className="size-6" /> This tab is empty. Add widgets from
              the Catalog.
            </button>
          ) : (
            <SortableList
              key={tab.id}
              total={placements.length}
              noun="widget"
              onMove={(f, t) => dash.actions.movePlacement(tab.id, f, t)}
            >
              {placements.map((p, i) => (
                <PlacementC
                  key={p.id}
                  p={p}
                  index={i}
                  total={placements.length}
                  tab={tab}
                  dash={dash}
                />
              ))}
            </SortableList>
          )}
        </div>
      </div>
      <NameDialog
        open={creating}
        onOpenChange={setCreating}
        title="New tab"
        initial=""
        onSave={(n) => dash.actions.createTab(n)}
      />
      <CatalogC
        key={tab.id}
        open={catalog}
        onOpenChange={setCatalog}
        dash={dash}
        tab={tab}
      />
    </div>
  );
}
