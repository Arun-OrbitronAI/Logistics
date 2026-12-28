# Roles, Templates and Tabs

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

## Which Widgets a User may see

The Product decides which Widgets the User may see with `canAccessWidget`, a
sync function from a Widget's ID to `true` or `false`: the framework never
sees Roles (ADR 0009). It is asked on every render, so pass a new function when
access changes. The Catalog lists only the Widgets it permits. A Placement of
a Widget it does not permit is hidden and the Layout closes the gap, but the
Placement stays in the Dashboard document, and comes back where it was when
access returns.

## Templates

To start each User from the Templates of their Roles, pass `loadTemplates`:
an async function answering the User's Templates, already resolved, in
order. Each `Template` is `{ id, revision, name, placements }`, a Placement
being `{ widgetId, size }`. It is read once, with the document (a failure
shows the load error and its _Retry_). A first-time User gets one Tab per
Template, rebuilt from the current Templates on every load and saved only
with their first edit. A Template Tab follows its Template until the User
edits it (ADR 0009): when the Template's `revision` changes it is rebuilt in
place, and when the Template leaves the list it goes. Once edited, the Tab is
the User's. A new Template is appended as a Tab, unless the User deleted its
Tab before. A Template update is not saved on its own: it is saved with
the User's next save, an edit or, once the Dashboard is saved, a Tab chosen.

## Tabs

The tab bar shows each Tab, and choosing one makes it the document's active
Tab. Choosing a Tab is not an edit: it is saved with a Dashboard that has been
saved, and a Dashboard never saved stays unsaved until its first edit.

To bind the Tab to a router, pass `activeTabId` and `onActiveTabChange`
together. `activeTabId` then decides the Tab shown, in place of the document's
active one. `onActiveTabChange` is called with a Tab's id when the User chooses
it, adds it, or deletes the Tab shown before it; answer by passing that id back
as `activeTabId`. With `activeTabId` alone the tab bar cannot change the Tab.

## Edit mode

_Customize_ enters Edit mode and _Done_ leaves it. In Edit mode the User
opens the Catalog with _Add widgets_, picks any number of Widgets and adds them,
at their default size, to the Tab chosen in _Add to_: the same Widget may go on
several Tabs. They also remove a Placement, and add, rename and delete Tabs.
_Delete tab_ asks first, because the Tab's Placements go with it, and the last
Tab cannot be deleted. Each change is saved like any other edit. A read-only
document has no Edit mode.

Each Placement's _Move_ menu moves it earlier, later, first or last among the
Placements the User sees, or to the end of another Tab, which is then shown.
_Copy to tab_, offered when there is another Tab, adds a new Placement of the
same Widget at the end of that Tab. The shown Tab's _Move tab_ menu moves it
earlier, later, first or last on the tab bar. After each, focus returns to the
moved Placement, or to the Tab's button, and a polite live region says what
happened. When the Product keeps another Tab shown, focus goes to the shown
Tab's heading.

In Edit mode each Placement, and each Tab on the tab bar, also has a drag
handle, _Drag_ and its title. Dragging it with a pointer moves the Placement
among those the User sees, whatever their sizes, or the Tab along the tab
bar; a Placement the User may not see keeps its place. The keyboard drags too,
best-effort: Space picks it up, the arrow keys move it, Space drops it and
Escape puts it back. The Move menus stay the accessible way to rearrange. A
drop is saved like any other edit, and the live region says where it went.
Drag and drop is [dnd-kit](https://dndkit.com) 0.5.4, bundled into the
package in a chunk loaded only when the User enters Edit mode: a Product does
not install it, and a Dashboard only looked at never loads it.
