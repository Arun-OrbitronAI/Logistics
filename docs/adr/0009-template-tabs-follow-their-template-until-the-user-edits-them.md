# Template Tabs follow their Template until the User edits them

The Product hands the framework the signed-in User's Templates, already
resolved, as an ordered list; the framework never sees Roles. Each Template
becomes one Template Tab, which follows its Template until the User edits it:
"customized" is tracked per Tab, not for the whole Dashboard, so a User who adds
a Tab of their own still receives updates to the Template Tabs they left alone
(FR-13). A Template Tab carries its Template's id and revision until the User's
first edit to it (adding, removing, reordering or moving a Placement, renaming
the Tab). That edit, or deleting the Tab, makes it an ordinary Tab that no
longer follows the Template, and settles the Template: the Dashboard document
(ADR 0008) records it, so the Template never comes back as a new Tab.

On every load a Template Tab is rebuilt in place when its Template's revision
changes, and removed when its Template leaves the User's list: a Template Tab
is the Role's, not the User's, so nothing of theirs is lost. A Template that is
new and not settled is appended as a Template Tab, so a User who gains a Role
gets its Templates. A first-time User's Dashboard is not saved until their
first edit, so until then it is simply rebuilt from the current Templates.

Which Widgets a User may see is the Product's answer too, through a sync
`canAccessWidget(widgetId)`. The Catalog lists only the Widgets it permits. A
Placement of a revoked Widget is hidden and the Layout closes its gap, but it
stays in the Dashboard document, through the User's edits, and comes back
where it was if access returns: losing a Role loses the User nothing. The
reference host answers from each User's Roles (ADR 0022).

Choosing which Tab to show is not an edit. It changes the active Tab in the
Dashboard document, and is saved only with a Dashboard that has already been
saved, or along with an edit on its way. So a first-time User who only looks
from Tab to Tab still saves nothing.
When the Product decides the Tab shown (`activeTabId`), an edit is made with
that Tab active, so it lands on the Tab the User is looking at, and the saved
document's active Tab is the one they edited.

## Considered Options

- **One "customized" flag for the whole Dashboard.** Simpler, but any edit,
  even adding a personal Tab, would freeze every Template Tab, and the PRD
  measures customization per Tab.
- **Template Tabs only for first-time Users** (FR-12 read literally). No
  settled list to keep, but a User who gains a Role never sees its
  Templates, and a Product has no way to add the Tabs for them.
- **Keeping a Template Tab whose Template is gone.** Leaves a stale Tab of
  mostly hidden Placements after a change of Role, and would differ from what a
  User with no saved Dashboard sees.

## Consequences

- The Dashboard document of ADR 0008 links a Template Tab to its Template
  with `templateId` and `templateRevision`, and says with `edited` whether its
  User has edited it; the Dashboard gains `settledTemplateIds`, for the
  Templates whose Tab the User deleted (an edited Tab settles its Template by
  keeping its link). Both new fields are optional, so documents saved before
  them still read, at `schemaVersion: 1`.
- Applying a Template update never writes on its own; it reaches storage with
  the User's next save (an edit, or a Tab chosen on a Dashboard already
  saved), so it adds no conflicts to ADR 0008's compare-and-set.
- A Role lost and then regained brings its Tabs back, because removing a
  Template Tab does not settle its Template. A Tab the User deleted never
  returns.

## Amendments

- 2026-12-27, PR #73: choosing which Tab to show is not an edit, and an edit
  made while the Product decides the Tab is made with that Tab active. The
  first version of this ADR did not say what a Tab choice was.
- 2026-12-27, PR #78: the Dashboard document links a Template Tab with the
  flat fields `templateId`, `templateRevision` and `edited`, where this ADR
  first said `template: { id, revision }`. The document model had shipped
  `templateId` and `edited` on every Tab before Templates were built, so the
  flat shape reads every document already saved, and the nested one would
  have needed a migration. The package is not published yet (`0.x`, ADR
  0013), so `schemaVersion` stays 1. `Template.revision` is a **Template
  revision** (GLOSSARY.md), not the Revision of ADR 0008.
- 2026-12-28, PR #80: the reference host has Roles now, and answers
  `canAccessWidget` and `loadTemplates` from them (ADR 0022), where this ADR
  said it permitted every Widget to every User.
