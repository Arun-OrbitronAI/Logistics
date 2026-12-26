# Widgets are the only extension point

A Product extends the dashboard by registering Widgets, and in no other way.
The framework's own interface (the tab bar, the Catalog dialog, the frame
around each Placement, its loading, empty and error states) can be themed
through CSS variables and its strings overridden, but a Product cannot swap
any of it for its own component. One decided interface gives every Product the
same behaviour and accessibility, and the framework can change its internals
without breaking anyone.

## Considered Options

- **Named slots or component overrides for the framework's interface.** More
  flexible, but every slot becomes public API, and a replaced piece can break
  keyboard access or the drag-and-drop it sits in.
