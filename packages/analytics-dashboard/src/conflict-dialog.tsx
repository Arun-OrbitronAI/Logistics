import { useId } from "react";
import { useMessages } from "./language";
import { focusOnMount, Modal } from "./modal";
import type { TabsElsewhere } from "./elsewhere";
import type { Conflict } from "./store";

/** A line for each Tab deleted or added elsewhere. */
function TabChanges({ tabs }: { tabs: TabsElsewhere }) {
  const messages = useMessages();
  return (
    <>
      {tabs.deleted.map(({ id, name }) => (
        <p key={id}>{messages.tabDeletedElsewhere(name)}</p>
      ))}
      {tabs.added.map(({ id, name }) => (
        <p key={id}>{messages.tabAddedElsewhere(name)}</p>
      ))}
    </>
  );
}

/**
 * Asks the User which Dashboard document to keep when a save was refused for
 * a stale Revision (ADR 0008), naming the Tabs deleted and added elsewhere
 * that keeping theirs would undo. Without a stored document this release can
 * read, only *Keep mine* is offered, which takes focus as the dialog opens.
 */
export function ConflictDialog({
  conflict,
  onUseStored,
  onKeepMine,
}: {
  conflict: Conflict;
  onUseStored: () => void;
  onKeepMine: () => void;
}) {
  const messages = useMessages();
  const descriptionId = useId();
  return (
    <Modal title={messages.conflict} alert describedBy={descriptionId}>
      <div
        id={descriptionId}
        className="ad:flex ad:flex-col ad:gap-2 ad:text-sm"
      >
        <p>
          {conflict.stored
            ? messages.savedElsewhere
            : messages.deletedElsewhere}
        </p>
        <TabChanges tabs={conflict.tabs} />
      </div>
      <div className="ad:flex ad:flex-wrap ad:gap-2">
        {conflict.document && (
          <button
            type="button"
            className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
            onClick={onUseStored}
          >
            {messages.useStored}
          </button>
        )}
        <button
          ref={focusOnMount}
          type="button"
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
          onClick={onKeepMine}
        >
          {messages.keepMine}
        </button>
      </div>
    </Modal>
  );
}
