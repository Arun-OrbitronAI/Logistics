import { type FormEvent, type ReactNode, useId } from "react";
import { DeleteTab } from "./delete-tab";
import { normalizeTabName, type Tab } from "./document";
import { useMessages } from "./language";
import {
  DragHandle,
  DragLayer,
  type Drop,
  tabWords,
  useDragList,
} from "./drag";
import { tabFocusKey } from "./rearrange";

/** One Tab on the tab bar: in Edit mode, with the handle it is dragged by. */
function TabItem({
  tab,
  shown,
  editing,
  onShow,
}: {
  tab: Tab;
  shown: boolean;
  editing: boolean;
  onShow: (tabId: string) => void;
}) {
  const messages = useMessages();
  return (
    <li data-movable={tab.id} className="ad:flex ad:items-center">
      {editing && <DragHandle label={messages.dragTab(tab.name)} />}
      <button
        type="button"
        aria-current={shown ? "page" : undefined}
        data-focus-key={tabFocusKey(tab.id)}
        onClick={() => onShow(tab.id)}
        className="ad:rounded-ad ad:px-3 ad:py-1 ad:text-sm ad:aria-[current=page]:bg-ad-secondary ad:aria-[current=page]:font-medium ad:aria-[current=page]:text-ad-secondary-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {tab.name}
      </button>
    </li>
  );
}

/** *Add tab*, at the end of the tab bar in Edit mode. */
function AddTab({ onAdd }: { onAdd: () => void }) {
  const messages = useMessages();
  return (
    <li>
      <button
        type="button"
        onClick={onAdd}
        className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {messages.addTab}
      </button>
    </li>
  );
}

/**
 * The Dashboard's Tabs, in order, each a button that shows it. In Edit mode
 * it also offers *Add tab*, and each Tab is dragged by its handle: `onDrop`
 * is told of each drop.
 */
export function TabBar({
  tabs,
  shownId,
  editing,
  onShow,
  onAdd,
  onDrop,
  say,
}: {
  tabs: readonly Tab[];
  shownId: string;
  editing: boolean;
  onShow: (tabId: string) => void;
  onAdd: () => void;
  onDrop: (drop: Drop) => void;
  /** Says what a drag does, in the Dashboard's live region. */
  say: (text: string) => void;
}) {
  const messages = useMessages();
  const bar = useDragList<HTMLUListElement>();
  return (
    <nav aria-label={messages.tabs}>
      <ul
        {...bar.marks}
        className="ad:flex ad:flex-wrap ad:items-center ad:gap-1"
      >
        {tabs.map((tab) => (
          <TabItem
            key={tab.id}
            tab={tab}
            shown={tab.id === shownId}
            editing={editing}
            onShow={onShow}
          />
        ))}
        {editing && <AddTab onAdd={onAdd} />}
      </ul>
      {editing && (
        <DragLayer
          {...bar.layer}
          group="tabs"
          movables={tabs}
          words={tabWords(messages)}
          onDrop={onDrop}
          say={say}
        />
      )}
    </nav>
  );
}

/** The Tab name field: it refuses a name of spaces alone. */
function TabNameField({ name }: { name: string }) {
  const messages = useMessages();
  const nameId = useId();
  return (
    <>
      <label htmlFor={nameId} className="ad:text-sm">
        {messages.tabName}
      </label>
      <input
        id={nameId}
        name="name"
        required
        pattern=".*\S.*"
        title={messages.tabNameBlank}
        defaultValue={name}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:bg-ad-background ad:px-2 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      />
    </>
  );
}

/**
 * Edit mode's controls for the shown Tab: rename it, move it with its Move
 * menu (`move`), or delete it once confirmed. A name of spaces alone is
 * refused, and after a rename the field shows the name as kept. The last Tab
 * cannot be deleted: a Dashboard always keeps one. Key it by the Tab's id, so
 * a name typed for one Tab does not stay for the next.
 */
export function TabSettings({
  tab,
  canDelete,
  onRename,
  onDelete,
  move,
}: {
  tab: Tab;
  canDelete: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  move: ReactNode;
}) {
  const messages = useMessages();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem(
      "name"
    ) as HTMLInputElement;
    onRename(field.value);
    field.value = normalizeTabName(field.value);
  }
  return (
    <form
      onSubmit={submit}
      aria-label={messages.tabSettings}
      className="ad:mb-4 ad:flex ad:flex-wrap ad:items-center ad:gap-2"
    >
      <TabNameField name={tab.name} />
      <button
        type="submit"
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {messages.rename}
      </button>
      {move}
      <DeleteTab tab={tab} canDelete={canDelete} onDelete={onDelete} />
    </form>
  );
}
