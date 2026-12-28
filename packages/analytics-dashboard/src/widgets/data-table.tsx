import {
  defineWidget,
  type PlacementSize,
  useLanguage,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import { useState } from "react";
import type { BaseWidgetOptions } from "./base";
import {
  type DataTableRow,
  type DataTableSort,
  nextSort,
  shownRows,
} from "./data-table-rows";

export type { DataTableCell, DataTableRow } from "./data-table-rows";

/** A DataTable's data: its rows, in the order to show them unsorted. */
export type DataTableData<TKey extends string = string> = {
  rows: readonly DataTableRow<TKey>[];
};

/** One column: the key its cells have in each row, and its heading. */
export type DataTableColumn<TKey extends string = string> = {
  key: TKey;
  label: string;
};

/** What `dataTableWidget` takes: a Base Widget's options, its columns and labels. */
export type DataTableOptions<TKey extends string> = BaseWidgetOptions<
  DataTableData<TKey>
> & {
  /** In the order shown. */
  columns: readonly DataTableColumn<TKey>[];
  /** Formats each number cell; told which column it is in. */
  formatValue?: (value: number, key: TKey) => string;
  /** The filter box's label. */
  filterLabel?: string;
  /** Shown when no row contains the filter. */
  noMatchLabel?: string;
};

/** The size of a new DataTable Placement unless the Product gives another. */
export const DATA_TABLE_DEFAULT_SIZE: PlacementSize = { columns: 2, rows: 2 };

type Table<TKey extends string> = {
  title: string;
  columns: readonly DataTableColumn<TKey>[];
  text: (row: DataTableRow<TKey>, key: TKey) => string;
  compareText: (a: string, b: string) => number;
  filterLabel: string;
  noMatchLabel: string;
};

/**
 * The table as the Product registered it, with the Dashboard's language for
 * each label and format it did not give (ADR 0020).
 */
function useTable<TKey extends string>({
  meta,
  columns,
  formatValue,
  filterLabel,
  noMatchLabel,
}: Pick<
  DataTableOptions<TKey>,
  "meta" | "columns" | "formatValue" | "filterLabel" | "noMatchLabel"
>): Table<TKey> {
  const { messages, formatNumber, compareText } = useLanguage();
  const format = formatValue ?? formatNumber;
  return {
    title: meta.title,
    columns,
    text: (row, key) => {
      const cell = row[key];
      return typeof cell === "number" ? format(cell, key) : cell;
    },
    compareText,
    filterLabel: filterLabel ?? messages.filterRows,
    noMatchLabel: noMatchLabel ?? messages.noRowsMatch,
  };
}

function arrow(direction: DataTableSort<string>["direction"]): string {
  return direction === "ascending" ? " ↑" : " ↓";
}

function Heading<TKey extends string>({
  column,
  sort,
  onSort,
}: {
  column: DataTableColumn<TKey>;
  sort: DataTableSort<TKey> | null;
  onSort: (key: TKey) => void;
}) {
  const direction = sort?.key === column.key ? sort.direction : undefined;
  return (
    <th
      scope="col"
      aria-sort={direction}
      className="ad:py-1 ad:pe-2 ad:text-start ad:font-medium"
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className="ad:rounded-ad ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2 ad:font-medium"
      >
        {column.label}
        <span aria-hidden="true">{direction ? arrow(direction) : ""}</span>
      </button>
    </th>
  );
}

function Rows<TKey extends string>({
  table,
  rows,
  shown,
}: {
  table: Table<TKey>;
  rows: readonly DataTableRow<TKey>[];
  shown: number[];
}) {
  return (
    <tbody>
      {shown.map((index) => (
        <tr key={index} className="ad:border-b ad:border-ad-border">
          {table.columns.map((column) => (
            <td key={column.key} className="ad:py-1 ad:pe-2 ad:tabular-nums">
              {table.text(rows[index], column.key)}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

function Filter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={label}
      placeholder={label}
      className="ad:rounded-ad ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2 ad:border ad:border-ad-input ad:bg-ad-background ad:px-2 ad:py-1 ad:text-sm"
    />
  );
}

function DataTable<TKey extends string>({
  table,
  data,
}: {
  table: Table<TKey>;
  data: DataTableData<TKey>;
}) {
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<DataTableSort<TKey> | null>(null);
  const keys = table.columns.map((column) => column.key);
  const { text, compareText } = table;
  const shown = shownRows(data.rows, {
    keys,
    text,
    compareText,
    filter,
    sort,
  });
  return (
    <div className="ad:flex ad:h-full ad:flex-col ad:gap-2">
      <Filter label={table.filterLabel} value={filter} onChange={setFilter} />
      <div className="ad:min-h-0 ad:flex-1 ad:overflow-auto">
        <table aria-label={table.title} className="ad:w-full ad:text-sm">
          <thead>
            <tr className="ad:border-b ad:border-ad-border">
              {table.columns.map((column) => (
                <Heading
                  key={column.key}
                  column={column}
                  sort={sort}
                  onSort={(key) => setSort(nextSort(sort, key))}
                />
              ))}
            </tr>
          </thead>
          <Rows table={table} rows={data.rows} shown={shown} />
        </table>
        {shown.length === 0 && (
          <p className="ad:py-2 ad:text-sm ad:text-ad-muted-foreground">
            {table.noMatchLabel}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * A Base Widget that shows rows in a table the User can sort by any column
 * and narrow with one text filter. Every row is shown: no pagination.
 */
export function dataTableWidget<TKey extends string>({
  columns,
  formatValue,
  filterLabel,
  noMatchLabel,
  defaultSize = DATA_TABLE_DEFAULT_SIZE,
  isEmpty = (data) => data.rows.length === 0,
  ...definition
}: DataTableOptions<TKey>): Widget {
  const { meta } = definition;
  const registered = { meta, columns, formatValue, filterLabel, noMatchLabel };
  return defineWidget<DataTableData<TKey>>({
    ...definition,
    defaultSize,
    isEmpty,
    loadComponent: async () =>
      function Shown({ data }: { data: DataTableData<TKey> }) {
        return <DataTable table={useTable(registered)} data={data} />;
      },
  });
}
