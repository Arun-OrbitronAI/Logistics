import {
  defineWidget,
  type PlacementSize,
  useLanguage,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import type { BaseWidgetOptions } from "./base";

/** A StatCard's data: one figure, and optionally the one it compares with. */
export type StatCardData = {
  /** `null` when there is no figure: the Frame shows its empty state. */
  value: number | null;
  /** The earlier figure; the StatCard shows the change from it. */
  previous?: number;
  /** Shown under the figure: what it covers, for example "Your tasks". */
  note?: string;
};

/** What `statCardWidget` takes: a Base Widget's options and its own. */
export type StatCardOptions = BaseWidgetOptions<StatCardData> & {
  /** Formats the figure and the change, for example as a currency. */
  formatValue?: (value: number) => string;
  /** Follows the change, for example "on last month". */
  comparisonLabel?: string;
};

/** The size of a new StatCard Placement unless the Product gives another. */
export const STAT_CARD_DEFAULT_SIZE: PlacementSize = { columns: 1, rows: 1 };

function change(
  value: number,
  previous: number,
  format: (value: number) => string
): string {
  const difference = value - previous;
  const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
  return `${sign}${format(Math.abs(difference))}`;
}

/** A Base Widget that shows one figure large, its change and its note. */
export function statCardWidget({
  formatValue,
  comparisonLabel,
  defaultSize = STAT_CARD_DEFAULT_SIZE,
  isEmpty = (data) => data.value === null,
  ...definition
}: StatCardOptions): Widget {
  function StatCard({ data }: { data: StatCardData }) {
    const { formatNumber } = useLanguage();
    const format = formatValue ?? formatNumber;
    const { value, previous, note } = data;
    return (
      <div className="ad:flex ad:flex-col ad:gap-1">
        <p className="ad:text-3xl ad:font-semibold ad:tabular-nums">
          {value === null ? "—" : format(value)}
        </p>
        {value !== null && previous !== undefined && (
          <p className="ad:text-sm ad:text-ad-muted-foreground">
            {[change(value, previous, format), comparisonLabel]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
        {note && (
          <p className="ad:text-xs ad:text-ad-muted-foreground">{note}</p>
        )}
      </div>
    );
  }
  return defineWidget<StatCardData>({
    ...definition,
    defaultSize,
    isEmpty,
    loadComponent: async () => StatCard,
  });
}
