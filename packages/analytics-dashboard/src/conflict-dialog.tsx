import { useEffect, useId, useRef } from "react";
import type { Conflict } from "./store";

const BUTTON =
  "ad:rounded-ad ad:border ad:border-ad-border ad:px-3 ad:py-1 ad:text-sm";

/**
 * Asks the User which Dashboard document to keep when a save was refused for
 * a stale Revision (ADR 0008). Without a stored document this release can
 * read, only *Keep mine* is offered.
 */
export function ConflictDialog({
  conflict,
  onUseOther,
  onKeepMine,
}: {
  conflict: Conflict;
  onUseOther: () => void;
  onKeepMine: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const keepMine = useRef<HTMLButtonElement>(null);
  // Its one action always offered takes focus as the dialog opens.
  useEffect(() => keepMine.current?.focus(), []);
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
          It was saved in another place while you were editing it here. Choose
          the version to keep.
        </p>
        <div className="ad:flex ad:flex-wrap ad:gap-2">
          {conflict.document && (
            <button type="button" className={BUTTON} onClick={onUseOther}>
              Use the other version
            </button>
          )}
          <button
            ref={keepMine}
            type="button"
            className={BUTTON}
            onClick={onKeepMine}
          >
            Keep mine
          </button>
        </div>
      </div>
    </div>
  );
}
