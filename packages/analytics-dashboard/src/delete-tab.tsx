import { useId, useRef, useState } from "react";
import type { Tab } from "./document";
import { useMessages } from "./language";
import { focusOnMount, Modal } from "./modal";

/** Asks before a Tab and its Placements go: the autosave makes it final. */
function ConfirmDelete({
  tab,
  onDelete,
  onCancel,
}: {
  tab: Tab;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const messages = useMessages();
  const descriptionId = useId();
  return (
    <Modal
      title={messages.confirmDeleteTab(tab.name)}
      alert
      describedBy={descriptionId}
      onClose={onCancel}
    >
      <p id={descriptionId} className="ad:text-sm">
        {messages.deleteTabWarning}
      </p>
      <div className="ad:flex ad:flex-wrap ad:gap-2">
        <button
          type="button"
          onClick={onDelete}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:text-ad-destructive ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.delete}
        </button>
        <button
          ref={focusOnMount}
          type="button"
          onClick={onCancel}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.cancel}
        </button>
      </div>
    </Modal>
  );
}

/**
 * Deletes a Tab once the User confirms, or says why the last one cannot be.
 * Cancelling gives focus back to the button.
 */
export function DeleteTab({
  tab,
  canDelete,
  onDelete,
}: {
  tab: Tab;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const messages = useMessages();
  const hintId = useId();
  const [confirming, setConfirming] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  function cancel() {
    setConfirming(false);
    // Stryker disable next-line OptionalChaining: the dialog opens only from the button
    deleteButton.current?.focus();
  }
  return (
    <>
      <button
        ref={deleteButton}
        type="button"
        onClick={() => setConfirming(true)}
        disabled={!canDelete}
        aria-describedby={canDelete ? undefined : hintId}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:text-ad-destructive ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {messages.deleteTab}
      </button>
      {!canDelete && (
        <p id={hintId} className="ad:text-xs ad:text-ad-muted-foreground">
          {messages.keepsOneTab}
        </p>
      )}
      {confirming && (
        <ConfirmDelete tab={tab} onDelete={onDelete} onCancel={cancel} />
      )}
    </>
  );
}
