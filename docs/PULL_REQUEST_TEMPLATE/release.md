## Release

<!-- The version going out, and what changed since the last release. -->

## Accessibility checklist

`npm run check` already runs axe on every state of the Dashboard: in jsdom
(`packages/analytics-dashboard/tests/*.test.tsx`) and in a real browser
(`e2e/accessibility.spec.ts`), against WCAG 2.2 AA. The checks below need a
person. Run them on the reference host (`npm run db:seed`, `npm run dev`,
sign in as Sam Member, open `/dashboard`) and tick each one. Write down any
failure, with the browser and screen reader, before you merge.

### Keyboard only

- [ ] Tab reaches every control in order: the tab bar, _Customize_, each
      Frame's _Refresh_ and _Show table_, and the data table's sort buttons
      and filter. Each control shows a visible focus ring.
- [ ] _Customize_ enters Edit mode, and _Done_ leaves it.
- [ ] A Placement's Move menu moves it earlier, later, first, last and to
      another Tab. Focus comes back to the Placement each time.
- [ ] _Copy to tab_ copies a Placement, and focus stays where it was.
- [ ] The Catalog opens, picks two Widgets with Space, adds them to the Tab
      chosen in _Add to_, and closes on Escape. Focus goes back to _Add
      widgets_.
- [ ] _Delete tab_ asks first with focus on _Cancel_. Escape keeps the Tab.
- [ ] Space on a Drag handle picks the Movable up, the arrow keys move it,
      Space drops it and Escape puts it back. Keyboard drag is best effort:
      the Move menu is the way that must work.
- [ ] Focus never lands on anything hidden.

### NVDA with Firefox or Chrome on Windows

- [ ] Each chart reads as an image named by its Widget's title. _Show table_
      reads its values as a table, with its column headers.
- [ ] Each Frame reads its title. A loading Frame says it is busy, an empty
      one says it has no data, and a failed one says so and offers _Retry_.
- [ ] A move, a copy and a drag are announced once.
- [ ] _Saving…_ and _All changes saved._ are read without moving focus.
- [ ] The Catalog and the _Delete tab_ dialog are read as dialogs, with
      their names.
- [ ] A sorted column says which way it is sorted.

### VoiceOver with Safari, on macOS and on iOS

- [ ] All of the NVDA checks above.
- [ ] On iOS, swiping reaches every control in Edit mode, and double-tap
      opens and chooses in a Move menu.

### 200% zoom

- [ ] At 200% zoom in a 1280-pixel-wide window, nothing is cut off or
      overlaps, and the page scrolls only down. The Layout drops to fewer
      columns.
- [ ] At 200% text size only (Firefox: _Zoom text only_), the Frames' text
      and buttons do not clip.

### Touch, on a phone and a tablet

- [ ] Every control can be tapped without hitting its neighbour, Drag
      handles included.
- [ ] A Drag handle drags a Placement and a Tab with a finger, and the page
      does not scroll while it drags.
- [ ] The Move menu works by tap alone, without dragging.
- [ ] A chart's _Show table_ and the data table's filter work, and the
      table scrolls inside its Frame.
