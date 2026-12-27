import { z } from "zod";
import { orThrowResponse } from "~/lib/http.server";
import { requireApiUser, widgetData } from "~/lib/services.server";
import type { Route } from "./+types/api.widgets.$widgetId";

// Widget data's resource route: each host Widget's `dataFetcher` reads it
// through the dashboards module's `fetchWidgetData`.

const paramsSchema = z.object({ widgetId: z.string().min(1) });

/** `GET`: the Widget's data now, or 404 for a Widget the host does not serve. */
export async function loader({ request, params }: Route.LoaderArgs) {
  await requireApiUser(request);
  const { widgetId } = paramsSchema.parse(params);
  return orThrowResponse(() => widgetData.read(widgetId));
}
