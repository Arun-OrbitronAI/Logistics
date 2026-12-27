import { data } from "react-router";
import { saveRequestSchema } from "~/modules/dashboards";
import { orThrowResponse } from "~/lib/http.server";
import { dashboardStore, requireApiUser } from "~/lib/services.server";
import type { Route } from "./+types/api.dashboard";

// The persistence adapter's resource route (ADR 0008): the signed-in User's
// Dashboard document. The page reaches it through the dashboards module's
// fetch adapter.

/** `GET`: what is stored for the User, `{ stored: null }` for nothing. */
export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireApiUser(request);
  return { stored: dashboardStore.load(user.id) };
}

/**
 * `PUT`: saves the User's document by compare-and-set on its Revision.
 * Answers `{ revision }`, or 409 with what is stored now.
 */
export async function action({ request }: Route.ActionArgs) {
  const user = await requireApiUser(request);
  if (request.method !== "PUT") {
    throw data({ message: "Save with PUT." }, { status: 405 });
  }
  const body = saveRequestSchema.safeParse(
    await request.json().catch(() => undefined)
  );
  if (!body.success) {
    throw data({ message: "Not a Dashboard save." }, { status: 400 });
  }
  const { document, expectedRevision } = body.data;
  return orThrowResponse(() =>
    dashboardStore.save(user.id, document, expectedRevision)
  );
}
