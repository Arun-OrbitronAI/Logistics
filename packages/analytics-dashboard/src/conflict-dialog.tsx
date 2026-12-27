import { useId } from "react";
import { focusOnMount, Modal } from "./modal";
import type { Conflict } from "./store";

const SAVED_ELSEWHERE =
  "It was saved in another place while you were editing it here. Choose which to keep.";
const DELETED_ELSEWHERE =
  "It was deleted in another place while you were editing it here. Keep yours to save it again.";

/**
 * Asks the User which Dashboard document to keep when a save was refused for
 * a stale Revision (ADR 0008). Without a stored document this release can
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
  const descriptionId = useId();
  return (
    <Modal
      title="Your Dashboard changed somewhere else"
      alert
      describedBy={descriptionId}
    >
      <p id={descriptionId} className="ad:text-sm">
        {conflict.stored ? SAVED_ELSEWHERE : DELETED_ELSEWHERE}
      </p>
      <div className="ad:flex ad:flex-wrap ad:gap-2">
        {conflict.document && (
          <button
            type="button"
            className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
            onClick={onUseStored}
          >
            Use the saved Dashboard
          </button>
        )}
        <button
          ref={focusOnMount}
          type="button"
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
          onClick={onKeepMine}
        >
          Keep mine
        </button>
      </div>
    </Modal>
  );
}
