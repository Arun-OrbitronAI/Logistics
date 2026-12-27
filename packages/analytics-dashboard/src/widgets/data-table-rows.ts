/** One cell of a DataTable: text, shown as it is, or a number, formatted. */
export type DataTableCell = string | number;

/** One row: a cell for each column's key. */
export type DataTableRow<TKey extends string> = Readonly<
  Record<TKey, DataTableCell>
>;

/** Which column the rows are sorted by, and which way. */
export type DataTableSort<TKey extends string> = {
  key: TKey;
  direction: "ascending" | "descending";
};

const TEXT = new Intl.Collator(undefined, { numeric: true });

/** Numbers by value, then text by its words and the numbers in it. */
function compare(a: DataTableCell, b: DataTableCell): number {
  if (typeof a === "number") return typeof b === "number" ? a - b : -1;
  return typeof b === "number" ? 1 : TEXT.compare(a, b);
}

/** The next sort when a column's header is pressed. */
export function nextSort<TKey extends string>(
  sort: DataTableSort<TKey> | null,
  key: TKey
): DataTableSort<TKey> {
  const ascending = sort?.key === key && sort.direction === "ascending";
  return { key, direction: ascending ? "descending" : "ascending" };
}

/** How the rows are shown: each cell's text, the filter and the sort. */
export type DataTableView<TKey extends string> = {
  keys: readonly TKey[];
  text: (row: DataTableRow<TKey>, key: TKey) => string;
  filter: string;
  sort: DataTableSort<TKey> | null;
};

/**
 * The rows to show, by their index in `rows`: those whose shown text contains
 * the filter, whatever its case, in the sort's order, or as given without one.
 */
export function shownRows<TKey extends string>(
  rows: readonly DataTableRow<TKey>[],
  { keys, text, filter, sort }: DataTableView<TKey>
): number[] {
  const query = filter.trim().toLocaleLowerCase();
  const matching = rows.flatMap((row, index) =>
    keys.some((key) => text(row, key).toLocaleLowerCase().includes(query))
      ? [index]
      : []
  );
  if (!sort) return matching;
  const order = sort.direction === "ascending" ? 1 : -1;
  return matching.sort(
    (a, b) => order * compare(rows[a][sort.key], rows[b][sort.key])
  );
}
