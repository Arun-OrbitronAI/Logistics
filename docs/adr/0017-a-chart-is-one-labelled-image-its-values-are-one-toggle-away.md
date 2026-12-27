# A chart is one labelled image; its values are one toggle away

Every chart Base Widget draws its chart inside one element with `role="img"`,
labelled with the Widget's title, and has a _Show table_ toggle that replaces
the chart with a table of the same values (ticket #42). Recharts' own
keyboard layer is turned off (`accessibilityLayer={false}`, and
`rootTabIndex={-1}` on the donut's ring), so the image holds no keyboard stop:
a keyboard or screen reader User reaches the values through _Show table_, the
one stop the chart has.

## Considered Options

- **Keep Recharts' accessibility layer.** It puts the chart in the tab order
  and steps through the data points with the arrow keys, and it gives the
  surface its own role and label. Inside a `role="img"` those roles are
  hidden from assistive technology anyway. The User gets keyboard stops that
  announce nothing, and each chart type behaves differently.
- **No image role; let each mark speak for itself.** A screen reader then
  reads axis ticks and legend text out of order, which is no way to read
  a value.

## Consequences

The table is the accessible view of every chart, so the table must show every
value the chart draws, formatted as the chart formats it. A new chart Base
Widget draws inside the same container and gets both the label and the
toggle.
