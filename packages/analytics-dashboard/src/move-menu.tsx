import { type KeyboardEvent, useId, useRef, useState } from "react";

/** One choice in a menu. A choice that goes nowhere is shown disabled. */
export type MenuChoice = {
  /** Unique in its menu: a step, or a Tab's id. */
  key: string;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
};

/** The open list of choices. Choosing one closes it first. */
function ChoiceList({
  id,
  label,
  choices,
  onKeyDown,
  close,
}: {
  id: string;
  label: string;
  choices: readonly MenuChoice[];
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  close: () => void;
}) {
  return (
    <ul
      id={id}
      aria-label={label}
      className="ad:absolute ad:end-0 ad:z-10 ad:mt-1 ad:flex ad:min-w-max ad:flex-col ad:gap-1 ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-background ad:p-1 ad:text-ad-foreground"
    >
      {choices.map((choice) => (
        <li key={choice.key}>
          <button
            type="button"
            disabled={choice.disabled}
            onKeyDown={onKeyDown}
            onClick={() => {
              close();
              choice.onSelect();
            }}
            className="ad:w-full ad:rounded-ad ad:px-2 ad:py-1 ad:text-start ad:text-sm ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
          >
            {choice.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * A button that shows or hides a list of choices: the Move menu (GLOSSARY.md)
 * and *Copy to tab*. Choosing closes it; where focus goes then is the
 * chooser's to decide. Escape closes it and gives focus back to the button.
 * `focusKey`, if given, names the button, so focus can be given back to it
 * after a move re-renders the Movable.
 */
export function ChoiceMenu({
  text,
  label,
  focusKey,
  choices,
}: {
  /** What the button shows. */
  text: string;
  /** What the button and its list are called: names the Movable. */
  label: string;
  focusKey?: string;
  choices: readonly MenuChoice[];
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    setOpen(false);
    // Stryker disable next-line OptionalChaining: the list shows only beside the button
    trigger.current?.focus();
  }
  return (
    <div className="ad:relative">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        data-focus-key={focusKey}
        onClick={() => setOpen(!open)}
        onKeyDown={closeOnEscape}
        className="ad:rounded-ad ad:border ad:border-ad-input ad:px-2 ad:py-0.5 ad:text-sm ad:whitespace-nowrap ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {text}
      </button>
      {open && (
        <ChoiceList
          id={listId}
          label={label}
          choices={choices}
          onKeyDown={closeOnEscape}
          close={() => setOpen(false)}
        />
      )}
    </div>
  );
}
