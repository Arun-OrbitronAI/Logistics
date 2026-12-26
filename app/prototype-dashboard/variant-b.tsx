// PROTOTYPE, throwaway. Variant B, "Edit mode": the Dashboard reads clean until the User
// presses Customize. Then whole frames drag, Tabs grow a handle, a name field and a delete
// button, and the Catalog opens as a side sheet so the grid stays in view.
import { GripVertical, MoreHorizontal, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { clockTime, usePlacementData, useSyncLabel } from "./data";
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

export const name = "Edit mode";

function TabB({
  tab,
  index,
  dash,
  edit,
  focusName,
}: {
  tab: Tab;
  index: number;
  dash: DashboardApi;
  edit: boolean;
  focusName: boolean;
}) {
  const active = dash.active?.id === tab.id;
  const { ref, handleRef, isDragging } = useSortableItem(
    tab.id,
    index,
    tab.name,
    { disabled: !edit }
  );
  const [confirm, setConfirm] = useState(false);
  if (!edit)
    return (
      <button
        ref={ref}
        type="button"
        role="tab"
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        onClick={() => dash.actions.select(tab.id)}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm whitespace-nowrap",
          active
            ? "bg-background font-medium shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {tab.name}
      </button>
    );
  return (
    <div
      ref={ref}
      className={cn(
        "flex items-center gap-0.5 rounded-md border bg-background py-0.5 pr-0.5 pl-1",
        active && "ring-1 ring-ring",
        isDragging && "opacity-60"
      )}
    >
      <button
        ref={handleRef}
        type="button"
        aria-label={`Move the ${tab.name} tab`}
        className="cursor-grab rounded p-0.5 text-muted-foreground hover:bg-accent"
      >
        <GripVertical className="size-3.5" />
      </button>
      <input
        // biome-ignore lint/a11y/noAutofocus: prototype
        autoFocus={focusName}
        aria-label="Tab name"
        defaultValue={tab.name}
        onFocus={(e) => {
          dash.actions.select(tab.id);
          if (focusName) e.currentTarget.select();
        }}
        onBlur={(e) =>
          e.currentTarget.value.trim() !== tab.name &&
          dash.actions.renameTab(tab.id, e.currentTarget.value.trim())
        }
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-7 w-28 bg-transparent px-1 text-sm outline-none"
      />
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Delete the ${tab.name} tab`}
        disabled={dash.tabs.length === 1}
        onClick={() => setConfirm(true)}
      >
        <X />
      </Button>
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

function PlacementB({
  p,
  index,
  total,
  tab,
  dash,
  edit,
  flash,
}: {
  p: Placement;
  index: number;
  total: number;
  tab: Tab;
  dash: DashboardApi;
  edit: boolean;
  flash: boolean;
}) {
  const widget = widgetById(p.widgetId);
  const data = usePlacementData(p.id, index);
  const sync = useSyncLabel(data.lastUpdated);
  const { ref, isDragging } = useSortableItem(p.id, index, widget.name, {
    disabled: !edit,
  });
  const el = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (flash)
      el.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [flash]);
  return (
    <section
      ref={(node) => {
        ref(node);
        el.current = node;
      }}
      aria-label={widget.name}
      className={cn(
        "group @container relative flex flex-col rounded-xl bg-card p-3 text-card-foreground transition-shadow",
        spanClass(widget.w, widget.h),
        edit
          ? "cursor-grab border border-dashed border-foreground/30 active:cursor-grabbing"
          : "border",
        isDragging && "z-10 shadow-xl ring-2 ring-ring",
        flash && "ring-2 ring-chart-2"
      )}
    >
      <header className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium">
          {widget.name}
        </h3>
        {!edit && (
          <>
            {data.refreshFailed ? (
              <button
                type="button"
                onClick={data.refresh}
                className="text-[11px] text-destructive hover:underline"
                title={`Last updated ${clockTime(data.lastUpdated)}`}
              >
                Couldn't refresh · Retry
              </button>
            ) : (
              <span
                className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
                title={sync}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    data.refreshing || data.status === "loading"
                      ? "animate-pulse bg-chart-4"
                      : "bg-chart-2"
                  )}
                />
                <span className="hidden @[320px]:inline">
                  {data.refreshing ? "Refreshing…" : sync}
                </span>
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Refresh ${widget.name}`}
              onClick={data.refresh}
              className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
            >
              <RefreshCw className={cn(data.refreshing && "animate-spin")} />
            </Button>
          </>
        )}
        {edit && (
          <div
            className="flex items-center gap-0.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Menu
              trigger={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Move ${widget.name}`}
                >
                  <MoreHorizontal />
                </Button>
              }
              items={moveItems(index, total, (to) =>
                dash.actions.movePlacement(tab.id, index, to)
              )}
            />
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Remove ${widget.name}`}
              onClick={() => dash.actions.removePlacement(tab.id, p.id)}
            >
              <X />
            </Button>
          </div>
        )}
      </header>
      <div
        className={cn(
          "mt-2 min-h-0 flex-1",
          edit && "pointer-events-none opacity-70 select-none"
        )}
      >
        <FrameBody widget={widget} data={data} />
      </div>
    </section>
  );
}

function SizeGlyph({ w, h }: { w: number; h: number }) {
  return (
    <div
      className="grid shrink-0 grid-cols-4 gap-px"
      aria-label={`${w} by ${h}`}
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className={cn(
            "size-2 rounded-[1px]",
            i % 4 < w && Math.floor(i / 4) < h ? "bg-foreground/60" : "bg-muted"
          )}
        />
      ))}
    </div>
  );
}

function CatalogB({
  open,
  onOpenChange,
  dash,
  tab,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dash: DashboardApi;
  tab: Tab;
  onAdded: (id: string) => void;
}) {
  const permitted = WIDGETS.filter(
    (w) =>
      dash.visible({ ...tab, placements: [{ id: "x", widgetId: w.id }] }).length
  );
  const categories = [...new Set(permitted.map((w) => w.category))];
  return (
    <Modal
      side="right"
      open={open}
      onOpenChange={onOpenChange}
      title="Add a widget"
      description={`Click a widget to put it at the end of ${tab.name}.`}
    >
      <div className="-mx-1 min-h-0 flex-1 space-y-5 overflow-y-auto px-1">
        {categories.map((c) => (
          <div key={c} className="space-y-1.5">
            <h4 className="text-xs font-medium text-muted-foreground">{c}</h4>
            {permitted
              .filter((w) => w.category === c)
              .map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() =>
                    onAdded(dash.actions.addPlacement(tab.id, w.id))
                  }
                  className="flex w-full items-center gap-3 rounded-lg border p-2.5 text-left hover:bg-accent"
                >
                  <SizeGlyph w={w.w} h={w.h} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{w.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {w.description}
                    </span>
                  </span>
                  <Plus className="size-4 text-muted-foreground" />
                </button>
              ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function VariantB({ dash }: { dash: DashboardApi }) {
  const [edit, setEdit] = useState(false);
  const [catalog, setCatalog] = useState(false);
  const [newTab, setNewTab] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [banner, setBanner] = useState(true);
  if (dash.failed)
    return <DashboardError onRetry={dash.actions.retryTemplates} />;
  const tab = dash.active;
  if (!tab) return null;
  const placements = dash.visible(tab);
  const fromTemplates =
    dash.save === "never" && dash.tabs.some((t) => t.template);
  return (
    <div className="space-y-4">
      {fromTemplates && banner && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 px-4 py-2.5 text-sm">
          <span className="flex-1">
            These tabs come ready-made for your role. Customize them however you
            like: your changes save as you go.
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Dismiss"
            onClick={() => setBanner(false)}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Dashboard tabs"
          className={cn(
            "flex flex-wrap items-center gap-1",
            !edit && "rounded-lg bg-muted p-1"
          )}
        >
          <SortableList
            total={dash.tabs.length}
            noun="tab"
            onMove={dash.actions.moveTab}
          >
            {dash.tabs.map((t, i) => (
              <TabB
                key={t.id}
                tab={t}
                index={i}
                dash={dash}
                edit={edit}
                focusName={newTab === t.id}
              />
            ))}
          </SortableList>
          {edit && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNewTab(dash.actions.createTab("New tab"))}
            >
              <Plus /> Tab
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {saveLabel(dash.save)}
          </span>
          {edit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCatalog(true)}
            >
              <Plus /> Add widget
            </Button>
          )}
          <Button
            size="sm"
            variant={edit ? "default" : "outline"}
            onClick={() => {
              setEdit((e) => !e);
              setNewTab(null);
            }}
          >
            {edit ? "Done" : "Customize"}
          </Button>
        </div>
      </div>
      <div role="tabpanel" aria-label={tab.name}>
        {placements.length === 0 && !edit ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center">
            <p className="font-medium">Nothing on this tab yet</p>
            <Button
              size="sm"
              onClick={() => {
                setEdit(true);
                setCatalog(true);
              }}
            >
              Customize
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
                <PlacementB
                  key={p.id}
                  p={p}
                  index={i}
                  total={placements.length}
                  tab={tab}
                  dash={dash}
                  edit={edit}
                  flash={flash === p.id}
                />
              ))}
            </SortableList>
            {edit && (
              <button
                type="button"
                onClick={() => setCatalog(true)}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-sm text-muted-foreground hover:bg-accent"
              >
                <Plus className="size-5" /> Add widget
              </button>
            )}
          </div>
        )}
      </div>
      <CatalogB
        open={catalog}
        onOpenChange={setCatalog}
        dash={dash}
        tab={tab}
        onAdded={(id) => {
          setFlash(id);
          setTimeout(() => setFlash(null), 1600);
        }}
      />
    </div>
  );
}
