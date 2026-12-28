# Analytics dashboard framework

A reusable analytics dashboard that any OrbitronAI **Product** installs: each
**User** arranges **Widgets** the Product supplies onto their own **Tabs**.

## Language

### Who

**Product**:
An OrbitronAI app that installs the framework and supplies its **Widgets**,
data, **Role** checks and storage. The reference host in this repo is one
**Product**.
_Avoid_: Consumer, client app, tenant

**User**:
Someone who signs in to a **Product** and has one **Dashboard**.
_Avoid_: Person, account, customer

**Role**:
What a **Product** says a **User** is, deciding which **Widgets** they may see
and which **Templates** they start from. A **User** may have several **Roles**,
or none.
_Avoid_: Permission, group, persona

**Access level**:
Admin or Member: what a **User** may do in the reference host's own pages,
such as completing anyone's task, and whose tasks the host counts for them in
its **Widgets**' data. It is not a **Role**: it does not decide which
**Widgets** a **User** may see.
_Avoid_: Role (for Admin or Member), user type

### What a User sees

**Dashboard**:
One **User**'s ordered set of **Tabs**.
_Avoid_: Workspace, board, page

**Tab**:
A named page of **Placements** on a **Dashboard**.
_Avoid_: View, sheet, screen

**Layout**:
The arrangement of the **Placements** on one **Tab**.
_Avoid_: Grid, positions, arrangement

**Widget**:
A self-contained card of analytics that a **Product** registers, listed in the
**Catalog**.
_Avoid_: Component, panel, tile, chart

**Base Widget**:
A **Widget** the framework ships ready-made, which a **Product** registers with
its own data and labels.
_Avoid_: Built-in widget, stock widget, default widget

**StatCard**:
A **Base Widget** that shows one figure and, optionally, its change from an
earlier one.
_Avoid_: KPI, metric card, number tile

**DataTable**:
A **Base Widget** that shows rows its **User** may sort by a column and narrow
with one text filter.
_Avoid_: Grid, list, report

**LineChart**, **BarChart**, **AreaChart**, **DonutChart**:
The chart **Base Widgets**. Each draws its **Series** as lines, side-by-side
bars, stacked areas or the slices of a ring, as an image with a _Show table_
toggle to its values.
_Avoid_: Graph, plot, pie (for the DonutChart)

**Series**:
One named set of values a chart **Base Widget** draws in one chart colour,
declared when the **Widget** is registered; a chart has one to five.
_Avoid_: Dataset, line (for any Series), metric

**Category**:
One labelled step along a LineChart's, BarChart's or AreaChart's axis, with a
value for each of its **Series**; a row of the chart's table.
_Avoid_: Bucket, point, x value

**Placement**:
One **Widget** on one **Tab**, at a position in its **Layout**. The same
**Widget** may have **Placements** on several **Tabs**; the screen still calls a
**Placement** a widget.
_Avoid_: Instance, widget instance, slot

**Catalog**:
The **Widgets** a **User**'s **Role** permits, from which they add
**Placements**.
_Avoid_: Library, gallery, palette

**Template**:
A preassembled **Tab** a **Product** publishes as the starting point for a
**Role**'s **Users**.
_Avoid_: Preset, default layout, starter

**Template Tab**:
A **Tab** built from a **Template** that its **User** has not edited, and so
still follows that **Template**.
_Avoid_: Untouched Tab, linked Tab

**Template revision**:
The marker a **Product** gives a **Template** and changes whenever it changes
the **Template**, so the **Template Tabs** built from the older one are
rebuilt. It is not a **Revision**: that one comes from storage and belongs to
a saved **Dashboard document**.
_Avoid_: Template version, edition

**Settled Template**:
A **Template** whose **Template Tab** its **User** has edited or deleted, so
it never comes back to their **Dashboard** as a new **Tab** (ADR 0009).
_Avoid_: Dismissed Template, hidden Template

**Frame**:
What the framework draws around each **Placement**: its title, its loading,
empty, error and stale states, when it last refreshed, and its menu. The
**Widget** draws only what goes inside.
_Avoid_: Card chrome, wrapper, shell

**Edit mode**:
The state of a **Dashboard**, entered with _Customize_ and left with _Done_,
in which its **User** may add, move, copy and remove **Placements** and change
**Tabs**.
_Avoid_: Design mode, customize mode

**Move menu**:
A **Placement**'s or **Tab**'s menu of moves (earlier, later, first, last, to
another **Tab**): the way to rearrange without dragging.
_Avoid_: Reorder menu, keyboard drag

**Movable**:
A **Placement** or a **Tab**, as what a **Move menu** or a **Drag handle**
moves to a new place in its list.
_Avoid_: Item, draggable, sortable

**Drag handle**:
The control in **Edit mode** that a **Placement** or a **Tab** is dragged by,
with a pointer or the keyboard, to a new place in its list.
_Avoid_: Grip, drag button

### How it is kept

**Dashboard document**:
One **User**'s whole **Dashboard**, saved as a single versioned document.
_Avoid_: Layout JSON, config, state

**Revision**:
The opaque marker a **Product**'s storage gives each saved **Dashboard
document**, so a save based on an older one is refused. A **Template** has a
marker of its own, its **Template revision**.
_Avoid_: Version, etag
