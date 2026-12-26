import { Link } from "react-router";
import { PrototypeDashboard } from "~/prototype-dashboard";
import { getUser } from "~/lib/services.server";
import type { Route } from "./+types/home";

export function meta() {
  return [{ title: "Logistics" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  return { name: user?.name ?? null };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <header className="flex items-center justify-between border-b px-6 py-3">
        <span className="font-semibold">Logistics</span>
        {loaderData.name ? (
          <span className="text-sm text-muted-foreground">
            Signed in as {loaderData.name}
          </span>
        ) : (
          <Link className="text-sm underline" to="/login">
            Sign in
          </Link>
        )}
      </header>
      <PrototypeDashboard />
    </>
  );
}
