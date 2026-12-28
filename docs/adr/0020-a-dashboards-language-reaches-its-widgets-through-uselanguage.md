# A Dashboard's language reaches its Widgets through `useLanguage`

A Product gives the framework's text as `messages` and its language as
`locale`, both props of `<Dashboard>` (ticket #33, spec #26 stories 43 and
55). They cover all the text the framework ships, so also the Move menus, the
Drag handles, what a screen reader hears, and the Base Widgets: their default
labels are keys of `messages`, and their numbers and text order follow
`locale`. A label or a `formatValue` a Product registers with a Base Widget
wins over both. A Widget's title and description, and the labels of its data,
stay the Product's.

A component reads them with `useLanguage()`, exported from the package root.
The Base Widgets use it like any other Widget (ADR 0006: Widgets are the only
extension point), so a Product's own Widget can show the same language.

## Considered Options

- **Labels and formats only per Widget.** `locale="fr-FR"` would still show
  `1,234.5`, and a Product would repeat the same four labels on every chart
  and table it registers. Story 43 asks for numbers in the User's locale.
- **Pass the language to each Widget as a prop.** `WidgetProps` holds only
  loaded data (ADR 0010), and every Widget would take a prop few use.
- **An i18n provider the Product renders.** The spec rules it out: the context
  is the Dashboard's own.

## Consequences

`Messages` and `Language` are public interface. A new piece of framework text
is a new key with an English fallback, never a literal in a component. A
format is resolved when a Widget renders, not when it is registered, so a new
`locale` shows at once.
