import { useState } from "react";
import { data, Form, Link } from "react-router";
import { z } from "zod";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { orThrowResponse } from "~/lib/http.server";
import { requireUser, taskStore } from "~/lib/services.server";
import { parseFormData } from "~/lib/validation";
import {
  isDone,
  normalizeTitle,
  TITLE_MAX_LENGTH,
  titleSchema,
} from "~/modules/tasks";
import type { Route } from "./+types/tasks";

const pageSchema = z.object({ page: z.coerce.number().int().min(1).catch(1) });

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const { page } = pageSchema.parse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  return {
    user: { name: user.name },
    page,
    ...taskStore.listForOwner(user.id, page),
  };
}

const actionSchema = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("create"), title: titleSchema }),
  z.object({
    intent: z.literal("complete"),
    taskId: z.coerce.number().int().positive(),
  }),
  z.object({
    intent: z.literal("remove"),
    taskId: z.coerce.number().int().positive(),
  }),
]);

// The action checks who is asking on its own: a loader guard does not protect it.
export async function action({ request }: Route.ActionArgs) {
  const user = await requireUser(request);
  const parsed = parseFormData(await request.formData(), actionSchema);
  if (!parsed.success) return data({ errors: parsed.errors }, { status: 400 });
  const input = parsed.data;
  if (input.intent === "create")
    orThrowResponse(() => taskStore.create(user.id, input.title));
  if (input.intent === "complete")
    orThrowResponse(() => taskStore.complete(user, input.taskId));
  if (input.intent === "remove")
    orThrowResponse(() => taskStore.remove(user, input.taskId));
  return { errors: null };
}

/**
 * Load the page's data again after every action, a refused one included.
 *
 * React Router skips that after a 4xx. But an action that threw just before
 * (a 403, say) left this route's data undefined, so a 400 on top of it would
 * render the page with no data.
 */
export function shouldRevalidate() {
  return true;
}

function NewTaskForm({ error }: { error?: string }) {
  const [draft, setDraft] = useState("");
  // The same normalisation the server applies, so the count matches what is saved.
  const length = normalizeTitle(draft).length;
  return (
    <Form
      method="post"
      className="flex items-start gap-2"
      onSubmit={() => setDraft("")}
    >
      <input type="hidden" name="intent" value="create" />
      <div className="flex-1">
        <Input
          name="title"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="New task"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {error ?? `${length} / ${TITLE_MAX_LENGTH}`}
        </p>
      </div>
      <Button type="submit">Add</Button>
    </Form>
  );
}

type Row = Route.ComponentProps["loaderData"]["rows"][number];

function TaskRow({ task }: { task: Row }) {
  return (
    <li className="flex items-center justify-between rounded-md border p-3">
      <span
        className={isDone(task) ? "text-muted-foreground line-through" : ""}
      >
        {task.title}
      </span>
      <Form method="post" className="flex gap-2">
        <input type="hidden" name="taskId" value={task.id} />
        {!isDone(task) && (
          <Button name="intent" value="complete" variant="outline" size="sm">
            Done
          </Button>
        )}
        <Button name="intent" value="remove" variant="ghost" size="sm">
          Delete
        </Button>
      </Form>
    </li>
  );
}

export default function Tasks({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { user, rows, page, pageCount, total } = loaderData;
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {user.name}'s tasks ({total})
        </h1>
        <Form method="post" action="/logout">
          <Button variant="link">Sign out</Button>
        </Form>
      </header>
      <NewTaskForm error={actionData?.errors?.title} />
      <ul className="space-y-2">
        {rows.map((task) => (
          <TaskRow key={task.id} task={task} />
        ))}
      </ul>
      <nav className="flex justify-between text-sm">
        {page > 1 ? <Link to={`?page=${page - 1}`}>Previous</Link> : <span />}
        <span>
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Link to={`?page=${page + 1}`}>Next</Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}
