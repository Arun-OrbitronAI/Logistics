// PROTOTYPE, throwaway. Variant A, "Always arrangeable": no edit mode. Every frame has a
// grip handle and a menu at all times; Tabs drag by pointer, the Tab menu moves them by keyboard;
// the Catalog is a centered dialog that stays open for several adds.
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
import { everyLabel, usePlacementData, useSyncLabel } from "./data";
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

export const name = "Always arrangeable";

function TabA({
  tab,
  index,
  dash,
  editing,
  setEditing,
}: {
  tab: Tab;
  index: number;
  dash: DashboardApi;
  editing: boolean;
  setEditing: (id: string | null) => void;
}) {
  const active = dash.active?.id === tab.id;
  const { ref, isDragging } = useSortableItem(tab.id, index, tab.name);
  const [confirm, setConfirm] = useState(false);
  const count = dash.tabs.length;
  return (
    <div
      ref={ref}
      className={cn(
        "group flex items-center border-b-2 border-transparent",
        active && "border-foreground",
        isDragging && "opacity-60"
      )}
    >
      {editing ? (
        <input
          // biome-ignore lint/a11y/noAutofocus: prototype
          autoFocus
          aria-label="Tab name"
          defaultValue={tab.name}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            dash.actions.renameTab(tab.id, e.currentTarget.value.trim());
            setEditing(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setEditing(null);
          }}
          className="my-1 h-8 w-36 rounded-md border bg-transparent px-2 text-sm"
        />
      ) : (
        <button
          type="button"
          role="tab"
          aria-selected={active}
          tabIndex={active ? 0 : -1}
          onClick={() => dash.actions.select(tab.id)}
          onDoubleClick={() => setEditing(tab.id)}
          className={cn(
            "px-3 py-2 text-sm whitespace-nowrap",
            active
              ? "font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.name}
        </button>
      )}
      {active && !editing && (
        <Menu
          trigger={
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`${tab.name} tab menu`}
            >
              <MoreHorizontal />
            </Button>
          }
          items={[
            { label: "Rename", onSelect: () => setEditing(tab.id) },
            ...moveItems(
              index,
              count,
              (to) => dash.actions.moveTab(index, to),
              { back: "left", fwd: "right" }
            ),
            "separator",
            {
              label: "Delete tab…",
              onSelect: () => setConfirm(true),
              destructive: true,
              disabled: count === 1,
            },
          ]}
        />
      )}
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

function TabBarA({ dash, onAdd }: { dash: DashboardApi; onAdd: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="flex items-end justify-between gap-4 border-b">
      <div
        role="tablist"
        aria-label="Dashboard tabs"
        className="flex min-w-0 items-end gap-1 overflow-x-auto"
      >
        <SortableList
          total={dash.tabs.length}
          noun="tab"
          keyboard={false}
          onMove={dash.actions.moveTab}
        >
          {dash.tabs.map((t, i) => (
            <TabA
              key={t.id}
              tab={t}
              index={i}
              dash={dash}
              editing={editing === t.id}
              setEditing={setEditing}
            />
          ))}
        </SortableList>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="New tab"
          className="mb-1"
          onClick={() => setEditing(dash.actions.createTab("New tab"))}
        >
          <Plus />
        </Button>
      </div>
      <div className="flex shrink-0 items-center gap-3 pb-1.5">
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {saveLabel(dash.save)}
        </span>
        <Button size="sm" onClick={onAdd}>
          <Plus /> Add widget
        </Button>
      </div>
    </div>
  );
}

function PlacementA({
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
  const sync = useSyncLabel(data.lastUpdated);
  const { ref, handleRef, isDragging } = useSortableItem(
    p.id,
    index,
    widget.name
  );
  return (
    <section
      ref={ref}
      aria-label={widget.name}
      className={cn(
        "@container flex flex-col rounded-xl border bg-card p-3 text-card-foreground",
        spanClass(widget.w, widget.h),
        isDragging && "z-10 shadow-lg ring-2 ring-ring"
      )}
    >
      <header className="flex items-center gap-1">
        <button
          ref={handleRef}
          type="button"
          aria-label={`Move ${widget.name}`}
          className="-ml-1 cursor-grab rounded p-0.5 text-muted-foreground hover:bg-accent active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium">
          {widget.name}
        </h3>
        {data.refreshFailed ? (
          <button
            type="button"
            onClick={data.refresh}
            className="text-[11px] text-destructive hover:underline"
          >
            Refresh failed · Retry
          </button>
        ) : (
          <span
            className="hidden truncate text-[11px] text-muted-foreground @[400px]:inline"
            title={`Refreshes ${everyLabel(widget.intervalSeconds)}`}
          >
            {sync}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Refresh ${widget.name}`}
          onClick={data.refresh}
          disabled={data.refreshing}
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
            "separator",
            {
              label: "Remove",
              destructive: true,
              onSelect: () => dash.actions.removePlacement(tab.id, p.id),
            },
          ]}
        />
      </header>
      <div className="mt-2 min-h-0 flex-1">
        <FrameBody widget={widget} data={data} />
      </div>
    </section>
  );
}

function CatalogA({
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
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const permitted = WIDGETS.filter(
    (w) =>
      dash.visible({ ...tab, placements: [{ id: "x", widgetId: w.id }] }).length
  );
  const shown = permitted.filter((w) =>
    `${w.name} ${w.description}`.toLowerCase().includes(query.toLowerCase())
  );
  const categories = [...new Set(shown.map((w) => w.category))];
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Add widgets to ${tab.name}`}
      description="New widgets go at the end of the tab."
    >
      <input
        aria-label="Search widgets"
        placeholder="Search widgets"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-9 rounded-md border bg-transparent px-3 text-sm"
      />
      <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
        {categories.map((c) => (
          <div key={c}>
            <h4 className="mb-1 text-xs font-medium text-muted-foreground uppercase">
              {c}
            </h4>
            <ul className="divide-y rounded-lg border">
              {shown
                .filter((w) => w.category === c)
                .map((w) => {
                  const onTab = tab.placements.filter(
                    (p) => p.widgetId === w.id
                  ).length;
                  return (
                    <li
                      key={w.id}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{w.name}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {w.description} · {w.w}×{w.h}
                          {onTab ? ` · ${onTab} on this tab` : ""}
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          dash.actions.addPlacement(tab.id, w.id);
                          setAdded(w.id);
                          setTimeout(() => setAdded(null), 1500);
                        }}
                      >
                        {added === w.id ? (
                          <>
                            <Check /> Added
                          </>
                        ) : (
                          "Add"
                        )}
                      </Button>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        {!shown.length && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No widgets match "{query}".
          </p>
        )}
      </div>
      <div className="flex justify-end">
        <Button size="sm" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      </div>
    </Modal>
  );
}

export function VariantA({ dash }: { dash: DashboardApi }) {
  const [catalog, setCatalog] = useState(false);
  if (dash.failed)
    return <DashboardError onRetry={dash.actions.retryTemplates} />;
  const tab = dash.active;
  if (!tab) return null;
  const placements = dash.visible(tab);
  return (
    <div className="space-y-4">
      <TabBarA dash={dash} onAdd={() => setCatalog(true)} />
      <div role="tabpanel" aria-label={tab.name}>
        {placements.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center">
            <p className="font-medium">This tab has no widgets yet</p>
            <Button size="sm" onClick={() => setCatalog(true)}>
              <Plus /> Add widget
            </Button>
          </div>
        ) : (
          <div className={GRID}>
            <SortableList
              key={tab.id}
              total={placements.length}
              noun="widget"
              onMove={(f, t) => dash.actions.movePlacement(tab.id, f, t)}
            >
              {placements.map((p, i) => (
                <PlacementA
                  key={p.id}
                  p={p}
                  index={i}
                  total={placements.length}
                  tab={tab}
                  dash={dash}
                />
              ))}
            </SortableList>
          </div>
        )}
      </div>
      <CatalogA
        open={catalog}
        onOpenChange={setCatalog}
        dash={dash}
        tab={tab}
      />
    </div>
  );
}
