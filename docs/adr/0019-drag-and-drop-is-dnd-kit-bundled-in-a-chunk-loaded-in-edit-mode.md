# Drag and drop is dnd-kit, bundled in a chunk loaded in Edit mode

In Edit mode a User drags a Placement or a Tab by its Drag handle (ticket
#40). The drag is `@dnd-kit/react` with `@dnd-kit/dom`, pinned at 0.5.4.
They are devDependencies of the package, bundled into its own `drag-*.js`
chunk, which the core imports lazily the first time Edit mode is entered.
A Product never installs dnd-kit, and a Dashboard that is only looked at
never loads it. `scripts/bundle-drag.js` fails the build if the core imports
dnd-kit up front, and `.size-limit.js` budgets the chunk.

dnd-kit's own `Accessibility` plugin is left out. What a screen reader hears
of a drag goes through the Dashboard's one live region, the one the Move
menus speak through. Keyboard drag (Space, the arrow keys, Space, Escape) is
best-effort: the Move menu stays the accessible way to rearrange.

## Considered Options

- **A peer dependency, as Recharts is.** Every Product would install and
  upgrade a library it never calls, and a version it picks could break
  dragging. Pre-1.0 releases of dnd-kit change their API between minors, so
  the package pins one and ships it.
- **Bundled into the core.** Every Dashboard would pay for dragging, though
  most are only looked at.
- **Keep dnd-kit's live region.** The page would have a second `status`
  beside the save status, announcing items by their ids, not their names.

## Consequences

Upgrading dnd-kit is a change to this package, tested by its own suite and
the Playwright drag tests. A new list that drags uses `DragLayer`, so it gets
the lazy chunk and the shared live region. A User who cannot drag reorders
through the Move menus, which must keep every move a drag can make.
