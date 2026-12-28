# Theming and language

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

## Theming

The framework is themed only in CSS, through its own `--ad-*` tokens
(ADR 0011). Set any of them on the framework's root or on any ancestor:

```css
:root {
  --ad-primary: oklch(0.45 0.2 260);
}
.dark {
  --ad-primary: oklch(0.8 0.12 260);
}
```

| Tokens                                                                 | What                               |
| ---------------------------------------------------------------------- | ---------------------------------- |
| `--ad-background`, `--ad-foreground`                                   | The Dashboard's surface and text   |
| `--ad-card`, `--ad-card-foreground`                                    | A Frame                            |
| `--ad-popover`, `--ad-popover-foreground`                              | Menus, dialogs and popovers        |
| `--ad-primary`, `--ad-secondary`, `--ad-accent` and each `-foreground` | Controls                           |
| `--ad-muted`, `--ad-muted-foreground`                                  | Quiet surfaces and secondary text  |
| `--ad-destructive`                                                     | Errors                             |
| `--ad-border`, `--ad-input`, `--ad-ring`                               | Borders, inputs and the focus ring |
| `--ad-chart-1` to `--ad-chart-5`                                       | Chart series, in order             |
| `--ad-radius`, `--ad-font-sans`                                        | Corner radius and the font         |

The defaults, light on `:root` and dark on `.dark`, have zero specificity, so
any rule of the Product's wins. Dark mode follows a `.dark` class on an
ancestor and nothing else; a Product that overrides a colour token writes its
dark value too. The defaults meet WCAG AA: 4.5:1 for text, 3:1 for the focus
ring and each chart series, on the background and on a Frame.

A shadcn/ui Product can instead import the opt-in mapping after
`styles.css`; each `--ad-x` then reads the Product's own `--x`:

```ts
import "@arun-orbitronai/analytics-dashboard/styles.css";
import "@arun-orbitronai/analytics-dashboard/shadcn.css";
```

## Language

The framework's own text is in English. Pass `messages` to give any of it in
the Product's language: an object of type `Messages`, whose keys are each a
string, or a function of what the text names (such as `confirmDeleteTab`,
`newTabName`, `refresh`, `remove` and `updated`), so a translation puts that
where its language does. A key not given stays English. The Base Widgets' default labels are in
`messages` too (`showTable`, `category`, `filterRows`, `noRowsMatch`); a label
given to a Base Widget when it is registered wins. A Widget's title and
description, and the labels of its columns and Series, are the Product's.

```tsx
import {
  Dashboard,
  type DashboardProps,
  type Messages,
} from "@arun-orbitronai/analytics-dashboard";

const french: Partial<Messages> = {
  customize: "Personnaliser",
  newTabName: (count) => `Onglet ${count}`,
  updated: (time) => `Mis à jour à ${time}`,
};

export function FrenchDashboard(
  props: Omit<DashboardProps, "messages" | "locale">
) {
  return <Dashboard {...props} messages={french} locale="fr-FR" />;
}
```

`locale`, a BCP 47 language tag, is set as the framework root's `lang`. It
formats when each Placement last refreshed and every number a Base Widget
shows without a `formatValue`, and orders a DataTable's text. Without it the
root takes the page's language, and times and numbers the runtime's format.

A Product's own Widget reads the same language with `useLanguage()`, in its
component: `messages`, `formatNumber`, `formatTime` and `compareText`.
