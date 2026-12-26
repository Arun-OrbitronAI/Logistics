// PROTOTYPE, throwaway: thin Radix wrappers that portal inside the framework root
// (so `.dark` on an ancestor reaches dialogs and menus), plus frame-independent pieces.
import { AlertDialog, Dialog, DropdownMenu } from "radix-ui";
import { createContext, type ReactNode, useContext } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { EmptyState, ErrorState, Skeleton, WidgetBody } from "./bodies";
import type { usePlacementData } from "./data";
import type { Widget } from "./model";

export const PortalContext = createContext<HTMLElement | null>(null);
const usePortal = () => useContext(PortalContext) ?? undefined;

const overlay =
  "fixed inset-0 z-40 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0";

export function Modal(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  side?: "center" | "right";
  className?: string;
}) {
  const container = usePortal();
  const right = props.side === "right";
  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className={cn(overlay, right && "bg-black/10")} />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex flex-col gap-4 border bg-background p-5 text-foreground shadow-lg outline-none",
            right
              ? "inset-y-0 right-0 w-[380px] max-w-full data-[state=open]:animate-in data-[state=open]:slide-in-from-right"
              : "top-1/2 left-1/2 max-h-[85vh] w-[560px] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl",
            props.className
          )}
        >
          <div>
            <Dialog.Title className="text-base font-semibold">
              {props.title}
            </Dialog.Title>
            {props.description && (
              <Dialog.Description className="text-sm text-muted-foreground">
                {props.description}
              </Dialog.Description>
            )}
          </div>
          {props.children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Confirm(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  body: ReactNode;
  confirm: string;
  cancel?: string;
  onConfirm: () => void;
  onCancel?: () => void;
  destructive?: boolean;
}) {
  const container = usePortal();
  return (
    <AlertDialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 flex w-[440px] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border bg-background p-5 text-foreground shadow-lg">
          <AlertDialog.Title className="text-base font-semibold">
            {props.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted-foreground">
            {props.body}
          </AlertDialog.Description>
          <div className="mt-2 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" size="sm" onClick={props.onCancel}>
                {props.cancel ?? "Cancel"}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant={props.destructive ? "destructive" : "default"}
                size="sm"
                onClick={props.onConfirm}
              >
                {props.confirm}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export type MenuItem =
  | {
      label: string;
      onSelect: () => void;
      disabled?: boolean;
      destructive?: boolean;
    }
  | "separator"
  | { label: string; items: MenuItem[] };

const itemClass =
  "flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-accent";

function Items({ items }: { items: MenuItem[] }) {
  const container = usePortal();
  return items.map((it, i) => {
    if (it === "separator")
      return (
        <DropdownMenu.Separator key={`s${i}`} className="my-1 h-px bg-border" />
      );
    if ("items" in it)
      return (
        <DropdownMenu.Sub key={it.label}>
          <DropdownMenu.SubTrigger className={itemClass}>
            {it.label} ›
          </DropdownMenu.SubTrigger>
          <DropdownMenu.Portal container={container}>
            <DropdownMenu.SubContent className="z-50 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
              <Items items={it.items} />
            </DropdownMenu.SubContent>
          </DropdownMenu.Portal>
        </DropdownMenu.Sub>
      );
    return (
      <DropdownMenu.Item
        key={it.label}
        disabled={it.disabled}
        onSelect={it.onSelect}
        className={cn(itemClass, it.destructive && "text-destructive")}
      >
        {it.label}
      </DropdownMenu.Item>
    );
  });
}

export function Menu({
  trigger,
  items,
  align = "end",
}: {
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
}) {
  const container = usePortal();
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal container={container}>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          className="z-50 min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <Items items={items} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Earlier / later / first / last: the non-drag path for a Placement or a Tab. */
export function moveItems(
  index: number,
  count: number,
  move: (to: number) => void,
  words = { back: "earlier", fwd: "later" }
): MenuItem[] {
  return [
    {
      label: `Move ${words.back}`,
      onSelect: () => move(index - 1),
      disabled: index === 0,
    },
    {
      label: `Move ${words.fwd}`,
      onSelect: () => move(index + 1),
      disabled: index === count - 1,
    },
    {
      label: "Move to the start",
      onSelect: () => move(0),
      disabled: index === 0,
    },
    {
      label: "Move to the end",
      onSelect: () => move(count - 1),
      disabled: index === count - 1,
    },
  ];
}

/** What the frame shows below its header, for every state but its own chrome. */
export function FrameBody({
  widget,
  data,
}: {
  widget: Widget;
  data: ReturnType<typeof usePlacementData>;
}) {
  if (data.status === "loading") return <Skeleton widget={widget} />;
  if (data.status === "error") return <ErrorState onRetry={data.refresh} />;
  if (data.status === "empty") return <EmptyState />;
  return <WidgetBody widget={widget} />;
}

export function DashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex min-h-80 flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center"
    >
      <p className="font-medium">Your Dashboard couldn't load.</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Check your connection and try again. Nothing you've arranged has been
        lost.
      </p>
      <Button size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

/** The stale-write dialog from the persistence decision: compare-and-set lost a race. */
export function StaleWriteDialog(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onUseOther: () => void;
  onKeepMine: () => void;
}) {
  return (
    <Confirm
      open={props.open}
      onOpenChange={props.onOpenChange}
      title="Your Dashboard changed somewhere else"
      body="It was saved from another window or device after you opened it. Keep your version here and replace that one, or use the other version and lose the changes you just made."
      cancel="Use the other version"
      confirm="Keep mine"
      onCancel={props.onUseOther}
      onConfirm={props.onKeepMine}
    />
  );
}

export const saveLabel = (s: "never" | "saving" | "saved") =>
  ({ never: "", saving: "Saving…", saved: "Saved" })[s];
