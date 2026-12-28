import { z } from "zod";
import { orThrowResponse } from "~/lib/http.server";
import { requireApiUser, roleStore, widgetData } from "~/lib/services.server";
import type { Route } from "./+types/api.widgets.$widgetId";

// Widget data's resource route: each host Widget's `dataFetcher` reads it
// through the dashboards module's `fetchWidgetData`.

const paramsSchema = z.object({ widgetId: z.string().min(1) });

/**
 * `GET`: the Widget's data now, as the signed-in User may see it: 404 for a
 * Widget the host does not serve, 403 for one their Roles do not permit.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApiUser(request);
  const { widgetId } = paramsSchema.parse(params);
  const roles = roleStore.rolesOf(user.id);
  return orThrowResponse(() =>
    widgetData.read({ actor: user, roles }, widgetId)
  );
}
