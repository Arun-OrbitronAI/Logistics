import { type KeyboardEvent, type ReactNode, useId } from "react";

/** Gives an element focus as it mounts: pass it as a `ref`. */
export function focusOnMount(element: HTMLElement | null) {
  element?.focus();
}

const FOCUSABLE = [
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "a[href]",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/**
 * Keeps Tab and Shift+Tab inside the dialog: past its last control focus goes
 * to its first, and before its first to its last.
 */
function containFocus(event: KeyboardEvent<HTMLElement>) {
  const controls = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE),
  ];
  const [from, to] = event.shiftKey
    ? [controls[0], controls.at(-1)]
    : [controls.at(-1), controls[0]];
  if (!to || event.currentTarget.ownerDocument.activeElement !== from) return;
  event.preventDefault();
  to.focus();
}

/**
 * A modal dialog over the page, titled, that keeps focus inside it. Escape
 * closes it when it has `onClose`. An `alert` interrupts to ask for a choice.
 */
export function Modal({
  title,
  alert = false,
  describedBy,
  onClose,
  children,
}: {
  title: string;
  alert?: boolean;
  describedBy?: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Tab") containFocus(event);
    else if (event.key === "Escape") onClose?.();
  }
  return (
    <div className="ad:fixed ad:inset-0 ad:z-50 ad:grid ad:place-items-center ad:bg-black/50 ad:p-4">
      <dialog
        open
        role={alert ? "alertdialog" : undefined}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        onKeyDown={handleKey}
        className="ad:static ad:m-0 ad:flex ad:max-h-full ad:w-full ad:max-w-lg ad:flex-col ad:gap-4 ad:overflow-y-auto ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-background ad:p-6 ad:text-ad-foreground"
      >
        <h2 id={titleId} className="ad:text-lg ad:font-semibold">
          {title}
        </h2>
        {children}
      </dialog>
    </div>
  );
}
