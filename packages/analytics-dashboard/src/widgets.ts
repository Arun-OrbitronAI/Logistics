// The Base Widget factories. Each registers through the package's own entry,
// so a Base Widget and a Product's own Widget share one registry.
export type { BaseWidgetOptions } from "./widgets/base";
export {
  DATA_TABLE_DEFAULT_SIZE,
  type DataTableCell,
  type DataTableColumn,
  type DataTableData,
  type DataTableOptions,
  type DataTableRow,
  dataTableWidget,
} from "./widgets/data-table";
export {
  STAT_CARD_DEFAULT_SIZE,
  type StatCardData,
  type StatCardOptions,
  statCardWidget,
} from "./widgets/stat-card";
export {
  type ChartOptions,
  type ChartSeries,
  MAX_SERIES,
} from "./widgets/chart";
export {
  areaChartWidget,
  barChartWidget,
  CATEGORY_CHART_DEFAULT_SIZE,
  type CategoryChartData,
  type CategoryChartOptions,
  type ChartCategory,
  DONUT_CHART_DEFAULT_SIZE,
  type DonutChartData,
  type DonutChartOptions,
  donutChartWidget,
  lineChartWidget,
} from "./widgets/charts";
