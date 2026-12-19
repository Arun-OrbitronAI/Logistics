import { Link } from "react-router";
import { getUser } from "~/lib/services.server";
import type { Route } from "./+types/home";

export function meta() {
  return [{ title: "Full-stack factory template" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  return { name: user?.name ?? null };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <h1 className="text-3xl font-semibold">Full-stack factory template</h1>
      <p className="text-muted-foreground">
        React Router with server loaders and actions, Drizzle on SQLite, and the
        tasks module as a worked example of the coding standards.
      </p>
      {loaderData.name ? (
        <p>
          Signed in as {loaderData.name}.{" "}
          <Link className="underline" to="/tasks">
            Open your tasks
          </Link>
        </p>
      ) : (
        <Link className="underline" to="/login">
          Sign in
        </Link>
      )}
    </main>
  );
}
