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
and which **Templates** they start from.
_Avoid_: Permission, group, persona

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
A preassembled **Tab** an admin publishes as the starting point for a
**Role**'s **Users**.
_Avoid_: Preset, default layout, starter

**Template Tab**:
A **Tab** built from a **Template** that its **User** has not edited, and so
still follows that **Template**.
_Avoid_: Untouched Tab, linked Tab
