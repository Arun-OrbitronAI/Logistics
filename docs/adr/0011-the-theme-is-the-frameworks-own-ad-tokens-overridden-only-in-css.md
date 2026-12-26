# The theme is the framework's own `--ad-*` tokens, overridden only in CSS

The framework is themed through its own public CSS variables, named after
shadcn/ui's semantic set with an `ad-` prefix (`--ad-background`,
`--ad-primary`, `--ad-chart-1`, `--ad-radius`, `--ad-font-sans`, and so on). It
ships light and dark defaults for each one, at zero specificity on `:root` and
`.dark`, so a Product overrides any of them in its own CSS, on the framework's
root or on any ancestor. The framework never reads a Product's unprefixed
variables unless the Product imports the opt-in `shadcn.css`, which maps each
`--ad-x` to `var(--x)`. Dark mode follows a `.dark` class on an ancestor and
nothing else. This replaces PRD §9's NovaOS defaults and drops the PRD's
`theme` prop and `ThemeProvider`. The token names are public interface, the
same list for Products and for Widget authors (ADR 0006: the interface is
themed, never replaced).

## Considered Options

- **Read shadcn's own variables (`--background`, `--primary`) directly.** A
  shadcn Product would match with no work, but a Product without shadcn has
  nothing defined, and one whose `--border` or `--primary` means something else
  breaks the framework without warning.
- **A `theme` prop or `ThemeProvider`.** It could only write the same CSS
  variables as an inline style, which a Product can already put on a wrapper it
  owns, for example a brand colour per tenant. That's a second path with no
  extra power.
- **Defaults declared on the framework's root element.** Then an override on
  an ancestor never reaches it, because an element's own declaration beats an
  inherited value.
- **Follow `prefers-color-scheme`, or a `colorScheme` prop.** Products already
  decide light or dark themselves. The `.dark` class is shadcn's and
  next-themes' convention, and any other signal is one class on a wrapper.

## Consequences

Dialogs, menus and popovers are portalled inside the framework's root, not into
`body`, so they inherit the tokens and the Product's overrides. An ancestor with
`transform` or `filter` traps those fixed-position overlays. A Product that
overrides a token must also write its dark value.
