# Template Tabs follow their Template until the User edits them

The Product hands the framework the signed-in User's Templates, already
resolved, as an ordered list; the framework never sees Roles. Each Template
becomes one Tab, and that Tab follows its Template until the User edits it:
"customized" is tracked per Tab, not for the whole Dashboard, so a User who adds
a Tab of their own still receives updates to the Template Tabs they left alone
(FR-13). A Tab built from a Template carries the Template's id and revision
until the User's first edit to it (adding, removing, reordering or moving a
Placement, renaming the Tab); that edit, or deleting the Tab, drops the link
and settles the Template's id in the Dashboard document (ADR 0008).

On every load an untouched Template Tab is rebuilt in place when its Template's
revision changes, and removed when its Template leaves the User's list: an
untouched Tab is the Role's, not the User's, so nothing of theirs is lost. A
Template that is new and not settled is appended as a Tab, so a User who gains a
Role gets its Templates. A first-time User's Dashboard is not saved until their
first edit, so until then it is simply rebuilt from the current Templates.

## Considered Options

- **One "customized" flag for the whole Dashboard.** Simpler, but any edit,
  even adding a personal Tab, would freeze every Template Tab, and the PRD
  measures customization per Tab.
- **Template Tabs only for first-time Users** (FR-12 read literally). No
  settled list to keep, but a User who gains a Role never sees its
  Templates, and a Product has no way to add the Tabs for them.
- **Keeping an untouched Tab whose Template is gone.** Leaves a stale Tab of
  mostly hidden Placements after a change of Role, and would differ from what a
  User with no saved Dashboard sees.

## Consequences

- The Dashboard document of ADR 0008 gains `template: { id, revision }` on a Tab and
  `settledTemplateIds` on the Dashboard, at `schemaVersion: 1`.
- Applying a Template update never writes on its own; it reaches storage with
  the User's next edit, so it adds no conflicts to ADR 0008's compare-and-set.
- A Role lost and then regained brings its Tabs back, because removing an
  untouched Tab does not settle its Template. A Tab the User deleted never
  returns.
