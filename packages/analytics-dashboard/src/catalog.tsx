import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useState,
} from "react";
import type { Tab } from "./document";
import type { RegisteredWidget } from "./widget";

/** The first Widget's checkbox takes focus as the Catalog opens. */
function focusOnMount(input: HTMLInputElement | null) {
  input?.focus();
}

/** A modal dialog over the page, titled, that Escape closes. */
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") onClose();
  }
  return (
    <div className="ad:fixed ad:inset-0 ad:z-50 ad:grid ad:place-items-center ad:bg-black/50 ad:p-4">
      <dialog
        open
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={closeOnEscape}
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

/** One checkbox per Widget, with its title and description. */
function WidgetPicker({
  widgets,
  picked,
  onToggle,
}: {
  widgets: readonly RegisteredWidget[];
  picked: ReadonlySet<string>;
  onToggle: (widgetId: string) => void;
}) {
  const idPrefix = useId();
  return (
    <fieldset className="ad:flex ad:flex-col ad:gap-2">
      <legend className="ad:mb-2 ad:text-sm ad:font-medium">Widgets</legend>
      {widgets.length === 0 && (
        <p className="ad:text-sm ad:text-ad-muted-foreground">
          No widgets to add.
        </p>
      )}
      {widgets.map((widget, index) => (
        <div key={widget.id} className="ad:flex ad:items-start ad:gap-2">
          <input
            ref={index === 0 ? focusOnMount : undefined}
            id={`${idPrefix}-${widget.id}`}
            type="checkbox"
            checked={picked.has(widget.id)}
            onChange={() => onToggle(widget.id)}
            aria-describedby={`${idPrefix}-${widget.id}-about`}
            className="ad:mt-1"
          />
          <div className="ad:text-sm">
            <label
              htmlFor={`${idPrefix}-${widget.id}`}
              className="ad:font-medium"
            >
              {widget.meta.title}
            </label>
            <p
              id={`${idPrefix}-${widget.id}-about`}
              className="ad:text-ad-muted-foreground"
            >
              {widget.meta.description}
            </p>
          </div>
        </div>
      ))}
    </fieldset>
  );
}

/** The *Add to* picker: which Tab the picked Widgets go on. */
function TabPicker({
  tabs,
  tabId,
  onChange,
}: {
  tabs: readonly Tab[];
  tabId: string;
  onChange: (tabId: string) => void;
}) {
  const id = useId();
  return (
    <div className="ad:flex ad:items-center ad:gap-2">
      <label htmlFor={id} className="ad:text-sm">
        Add to
      </label>
      <select
        id={id}
        value={tabId}
        onChange={(event) => onChange(event.target.value)}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:bg-ad-background ad:px-2 ad:py-1 ad:text-sm"
      >
        {tabs.map((tab) => (
          <option key={tab.id} value={tab.id}>
            {tab.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** *Add*, once a Widget is picked, and *Cancel*. */
function Actions({
  canAdd,
  onCancel,
}: {
  canAdd: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="ad:flex ad:flex-wrap ad:gap-2">
      <button
        type="submit"
        disabled={!canAdd}
        className="ad:rounded-ad ad:bg-ad-primary ad:px-3 ad:py-1 ad:text-sm ad:text-ad-primary-foreground ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        Add
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        Cancel
      </button>
    </div>
  );
}

/** Picks or unpicks a Widget. */
function toggled(picked: ReadonlySet<string>, widgetId: string) {
  const next = new Set(picked);
  if (!next.delete(widgetId)) next.add(widgetId);
  return next;
}

/**
 * The Catalog: every Widget the User may add, any number of which they pick
 * at once and add to the Tab they choose. A Widget already on a Tab may be
 * added again, to it or to another.
 */
export function Catalog({
  widgets,
  tabs,
  initialTabId,
  onAdd,
  onClose,
}: {
  widgets: readonly RegisteredWidget[];
  tabs: readonly Tab[];
  initialTabId: string;
  onAdd: (tabId: string, widgets: RegisteredWidget[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [tabId, setTabId] = useState(initialTabId);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAdd(
      tabId,
      widgets.filter(({ id }) => picked.has(id))
    );
  }
  return (
    <Modal title="Add widgets" onClose={onClose}>
      <form onSubmit={submit} className="ad:flex ad:flex-col ad:gap-4">
        <WidgetPicker
          widgets={widgets}
          picked={picked}
          onToggle={(widgetId) => setPicked(toggled(picked, widgetId))}
        />
        <TabPicker tabs={tabs} tabId={tabId} onChange={setTabId} />
        <Actions canAdd={picked.size > 0} onCancel={onClose} />
      </form>
    </Modal>
  );
}
