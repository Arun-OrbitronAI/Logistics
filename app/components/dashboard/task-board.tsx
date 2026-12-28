import { defineWidget } from "@arun-orbitronai/analytics-dashboard";
import { HostWidgetId, TASK_BOARD_SIZE } from "~/modules/dashboards";
import { BOARD_LIMIT } from "~/modules/tasks";
import { fromHost } from "./from-host";

// The host's own Widget, a Kanban board of tasks: how a Product builds a
// Widget the framework does not ship. It renders only data that has loaded;
// the Frame draws everything around it (ADR 0010).

/** What the Widget data resource route serves for the board (tasks module). */
type BoardTask = { id: number; title: string; owner: string };
type Board = { open: BoardTask[]; done: BoardTask[] };

function Column({ title, tasks }: { title: string; tasks: BoardTask[] }) {
  return (
    <section aria-label={title} className="min-w-0 flex-1 space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="space-y-2">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="rounded-md border border-border bg-muted/40 p-2"
          >
            <p className="text-sm">{task.title}</p>
            <p className="text-xs text-muted-foreground">{task.owner}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TaskBoard({ data }: { data: Board }) {
  return (
    <div className="flex gap-4">
      <Column title="Open" tasks={data.open} />
      <Column title="Done" tasks={data.done} />
    </div>
  );
}

export const taskBoardWidget = defineWidget<Board>({
  id: HostWidgetId.TaskBoard,
  meta: {
    title: "Task board",
    description: `The newest ${BOARD_LIMIT} open and done tasks.`,
  },
  defaultSize: TASK_BOARD_SIZE,
  dataFetcher: fromHost<Board>(),
  isEmpty: (board) => board.open.length + board.done.length === 0,
  loadComponent: async () => TaskBoard,
});
