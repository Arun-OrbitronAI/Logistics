import { Form, redirect } from "react-router";
import { z } from "zod";
import { Button } from "~/components/ui/button";
import { commitUserId } from "~/lib/session.server";
import { listSignInUsers } from "~/lib/services.server";
import { parseFormData } from "~/lib/validation";
import type { Route } from "./+types/login";

// Development sign-in: pick a seeded person. Replace with real authentication
// before this app holds real data (record the choice in an ADR).

export async function loader() {
  return { people: listSignInUsers() };
}

const signInSchema = z.object({ userId: z.coerce.number().int().positive() });

export async function action({ request }: Route.ActionArgs) {
  const parsed = parseFormData(await request.formData(), signInSchema);
  if (!parsed.success) return { errors: parsed.errors };
  return redirect("/tasks", {
    headers: { "Set-Cookie": await commitUserId(request, parsed.data.userId) },
  });
}

export default function Login({ loaderData }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-md space-y-4 p-8">
      <h1 className="text-2xl font-semibold">Sign in (development)</h1>
      <ul className="space-y-2">
        {loaderData.people.map((person) => (
          <li key={person.id}>
            <Form method="post">
              <input type="hidden" name="userId" value={person.id} />
              <Button
                type="submit"
                variant="outline"
                className="w-full justify-between"
              >
                <span>{person.name}</span>
                <span className="text-muted-foreground">
                  {person.accessLevel}
                </span>
              </Button>
            </Form>
          </li>
        ))}
      </ul>
    </main>
  );
}
