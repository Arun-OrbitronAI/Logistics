import { useId } from "react";
import type { Conflict } from "./store";

const SAVED_ELSEWHERE =
  "It was saved in another place while you were editing it here. Choose which to keep.";
const DELETED_ELSEWHERE =
  "It was deleted in another place while you were editing it here. Keep yours to save it again.";

/** The one action always offered takes focus as the dialog opens. */
function focusOnMount(button: HTMLButtonElement | null) {
  button?.focus();
}

/**
 * Asks the User which Dashboard document to keep when a save was refused for
 * a stale Revision (ADR 0008). Without a stored document this release can
 * read, only *Keep mine* is offered.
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
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div className="ad:fixed ad:inset-0 ad:z-50 ad:grid ad:place-items-center ad:bg-black/50 ad:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="ad:flex ad:max-w-md ad:flex-col ad:gap-3 ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-background ad:p-6"
      >
        <h2 id={titleId} className="ad:text-lg ad:font-semibold">
          Your Dashboard changed somewhere else
        </h2>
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
      </div>
    </div>
  );
}
