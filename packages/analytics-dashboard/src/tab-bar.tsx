import { type FormEvent, useId } from "react";
import type { Tab } from "./document";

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

/** Deletes the shown Tab, or says why the last one cannot be. */
function DeleteTab({
  canDelete,
  onDelete,
}: {
  canDelete: boolean;
  onDelete: () => void;
}) {
  const hintId = useId();
  return (
    <>
      <button
        type="button"
        onClick={onDelete}
        disabled={!canDelete}
        aria-describedby={canDelete ? undefined : hintId}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:text-ad-destructive ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        Delete tab
      </button>
      {!canDelete && (
        <p id={hintId} className="ad:text-xs ad:text-ad-muted-foreground">
          A Dashboard keeps at least one Tab.
        </p>
      )}
    </>
  );
}

/**
 * Edit mode's controls for the shown Tab: rename it, or delete it. The last
 * Tab cannot be deleted: a Dashboard always keeps one. Key it by the Tab's
 * id, so a name typed for one Tab does not stay for the next.
 */
export function TabSettings({
  tab,
  canDelete,
  onRename,
  onDelete,
}: {
  tab: Tab;
  canDelete: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const nameId = useId();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRename(String(new FormData(event.currentTarget).get("name")));
  }
  return (
    <form
      onSubmit={submit}
      aria-label="Tab settings"
      className="ad:mb-4 ad:flex ad:flex-wrap ad:items-center ad:gap-2"
    >
      <label htmlFor={nameId} className="ad:text-sm">
        Tab name
      </label>
      <input
        id={nameId}
        name="name"
        required
        defaultValue={tab.name}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:bg-ad-background ad:px-2 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      />
      <button
        type="submit"
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        Rename
      </button>
      <DeleteTab canDelete={canDelete} onDelete={onDelete} />
    </form>
  );
}
