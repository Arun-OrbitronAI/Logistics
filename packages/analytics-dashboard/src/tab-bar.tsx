import { type FormEvent, type ReactNode, useId } from "react";
import { DeleteTab } from "./delete-tab";
import { normalizeTabName, type Tab } from "./document";
import { tabFocusKey } from "./rearrange";

/**
 * The Dashboard's Tabs, in order, each a button that shows it. In Edit mode
 * it also offers *Add tab*.
 */
export function TabBar({
  tabs,
  shownId,
  editing,
  onShow,
  onAdd,
}: {
  tabs: readonly Tab[];
  shownId: string;
  editing: boolean;
  onShow: (tabId: string) => void;
  onAdd: () => void;
}) {
  return (
    <nav aria-label="Tabs">
      <ul className="ad:flex ad:flex-wrap ad:items-center ad:gap-1">
        {tabs.map((tab) => (
          <li key={tab.id}>
            <button
              type="button"
              aria-current={tab.id === shownId ? "page" : undefined}
              data-focus-key={tabFocusKey(tab.id)}
              onClick={() => onShow(tab.id)}
              className="ad:rounded-ad ad:px-3 ad:py-1 ad:text-sm ad:aria-[current=page]:bg-ad-secondary ad:aria-[current=page]:font-medium ad:aria-[current=page]:text-ad-secondary-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
            >
              {tab.name}
            </button>
          </li>
        ))}
        {editing && (
          <li>
            <button
              type="button"
              onClick={onAdd}
              className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
            >
              Add tab
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

/** The Tab name field: it refuses a name of spaces alone. */
function TabNameField({ name }: { name: string }) {
  const nameId = useId();
  return (
    <>
      <label htmlFor={nameId} className="ad:text-sm">
        Tab name
      </label>
      <input
        id={nameId}
        name="name"
        required
        pattern=".*\S.*"
        title="A Tab name cannot be only spaces."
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
      aria-label="Tab settings"
      className="ad:mb-4 ad:flex ad:flex-wrap ad:items-center ad:gap-2"
    >
      <TabNameField name={tab.name} />
      <button
        type="submit"
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        Rename
      </button>
      {move}
      <DeleteTab tab={tab} canDelete={canDelete} onDelete={onDelete} />
    </form>
  );
}
