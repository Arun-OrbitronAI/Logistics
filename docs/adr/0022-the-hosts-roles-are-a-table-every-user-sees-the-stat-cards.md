# The host's Roles are a table, and every User sees the StatCards

The reference host keeps each User's Roles in `user_roles`, one row per User
and Role, so a User has any number of Roles, none included. The dashboards
module answers the framework's two questions from them: `canAccessWidget`
permits the Widgets of each of the User's Roles, and `templatesFor` gives
one Template per Role, Operations first. A User with both Roles sees the
union of both Catalogs and both Template Tabs.

Every User, with Roles or without, may see the two StatCards (Open tasks,
Tasks done). Operations adds the task board, Tasks by User and two charts;
Finance adds the other two charts. The Widget data resource route asks the
same `canAccessWidget` and answers 403 for a Widget the User's Roles do not
permit, so the rule that hides a Widget in the page also guards its data.

The access level (Admin or Member) is not a Role and does not enter this
rule (GLOSSARY.md). The seeded Admin has no Roles.

## Considered Options

- **A User with no Roles sees no Widgets.** Simpler to state, but the seeded
  Admin's Dashboard would be empty with an empty Catalog, and nothing would
  show the Admin's wider counts (ADR 0018).
- **A `role` column on `users`.** One Role per User: the spec asks for any
  number, and the union of two Catalogs.
- **Hide Widgets only in the page.** The Widget data route would then serve
  a Finance Widget's data to an Operations User who asked for it by URL.

## Consequences

- Which Widgets and Templates each Role gets is one table of cells in
  `app/test/widget-access-rules.test.ts`.
- A seeded Placement of a Widget its User's Roles do not permit (Mo's Tasks
  by status) shows a revoked Placement: hidden, kept, and back if the Role is
  granted (ADR 0009).
- Changing a Template means changing its `revision` in
  `app/modules/dashboards/lib/roles.ts`.
