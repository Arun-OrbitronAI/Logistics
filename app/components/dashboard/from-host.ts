import type { FetchContext } from "@arun-orbitronai/analytics-dashboard";
import { fetchWidgetData } from "~/modules/dashboards/client";

const WIDGET_DATA_URL = "/api/widgets";

/**
 * A Widget's `dataFetcher` that reads the Widget data resource route, which
 * serves what the signed-in User may see.
 */
export function fromHost<TData>() {
  return (context: FetchContext) =>
    fetchWidgetData<TData>(WIDGET_DATA_URL, context);
}
