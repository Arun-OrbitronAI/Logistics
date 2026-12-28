import { type FormEvent, useId, useState } from "react";
import type { Tab } from "./document";
import { useMessages } from "./language";
import { focusOnMount, Modal } from "./modal";
import type { RegisteredWidget } from "./widget";

/** A Widget's checkbox, labelled by its title and described by its description. */
function WidgetOption({
  id,
  widget,
  first,
  picked,
  onToggle,
}: {
  id: string;
  widget: RegisteredWidget;
  first: boolean;
  picked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="ad:flex ad:items-start ad:gap-2">
      <input
        ref={first ? focusOnMount : undefined}
        id={id}
        type="checkbox"
        checked={picked}
        onChange={onToggle}
        aria-describedby={`${id}-about`}
        className="ad:mt-1"
      />
      <div className="ad:text-sm">
        <label htmlFor={id} className="ad:font-medium">
          {widget.meta.title}
        </label>
        <p id={`${id}-about`} className="ad:text-ad-muted-foreground">
          {widget.meta.description}
        </p>
      </div>
    </div>
  );
}

/**
 * One checkbox per Widget, with its title and description. The first takes
 * focus as the Catalog opens.
 */
function WidgetPicker({
  widgets,
  picked,
  onToggle,
}: {
  widgets: readonly RegisteredWidget[];
  picked: ReadonlySet<string>;
  onToggle: (widgetId: string) => void;
}) {
  const messages = useMessages();
  const idPrefix = useId();
  return (
    <fieldset className="ad:flex ad:flex-col ad:gap-2">
      <legend className="ad:mb-2 ad:text-sm ad:font-medium">
        {messages.widgets}
      </legend>
      {widgets.length === 0 && (
        <p className="ad:text-sm ad:text-ad-muted-foreground">
          {messages.noWidgetsToAdd}
        </p>
      )}
      {widgets.map((widget, index) => (
        <WidgetOption
          key={widget.id}
          id={`${idPrefix}-${widget.id}`}
          widget={widget}
          first={index === 0}
          picked={picked.has(widget.id)}
          onToggle={() => onToggle(widget.id)}
        />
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
  const messages = useMessages();
  const id = useId();
  return (
    <div className="ad:flex ad:items-center ad:gap-2">
      <label htmlFor={id} className="ad:text-sm">
        {messages.addTo}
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
function CatalogButtons({
  canAdd,
  onCancel,
}: {
  canAdd: boolean;
  onCancel: () => void;
}) {
  const messages = useMessages();
  return (
    <div className="ad:flex ad:flex-wrap ad:gap-2">
      <button
        type="submit"
        disabled={!canAdd}
        className="ad:rounded-ad ad:bg-ad-primary ad:px-3 ad:py-1 ad:text-sm ad:text-ad-primary-foreground ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {messages.add}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {messages.cancel}
      </button>
    </div>
  );
}

/** Picks or unpicks a Widget. */
function togglePicked(picked: ReadonlySet<string>, widgetId: string) {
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
  const messages = useMessages();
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
    <Modal title={messages.addWidgets} onClose={onClose}>
      <form onSubmit={submit} className="ad:flex ad:flex-col ad:gap-4">
        <WidgetPicker
          widgets={widgets}
          picked={picked}
          onToggle={(widgetId) => setPicked(togglePicked(picked, widgetId))}
        />
        <TabPicker tabs={tabs} tabId={tabId} onChange={setTabId} />
        <CatalogButtons canAdd={picked.size > 0} onCancel={onClose} />
      </form>
    </Modal>
  );
}
