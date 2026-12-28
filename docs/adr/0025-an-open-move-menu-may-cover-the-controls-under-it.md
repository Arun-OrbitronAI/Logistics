# An open Move menu may cover the controls under it

An open Move menu floats over the Placements below it, and can partly cover
their controls. axe counts a control that is partly covered as a target under
24 by 24 pixels (WCAG 2.2 AA, 2.5.8). We accept that while a Move menu is
open: the menu is there because the User opened it, Escape closes it, and
the control is then full size again.

So the browser accessibility test leaves axe's `target-size` rule out in the
states where a Move menu is open, and nowhere else. Every other AA rule still
runs there, and `target-size` runs in every other state.

## Considered Options

- **A menu that pushes the Placements down.** Nothing would be covered, but
  opening a menu would move the Layout under the User's pointer, and move it
  back on closing.
- **Leave the rule out everywhere.** A control that is too small on its own
  would then go unseen.

## Consequences

With a Move menu open, a control that is too small for another reason is not
reported in that state. The same control is checked with the menu closed. The
menu's own items are not checked for size by axe; the release checklist's
touch checks cover them (`docs/PULL_REQUEST_TEMPLATE/release.md`).
