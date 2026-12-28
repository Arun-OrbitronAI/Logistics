// The tasks module, server entry point. A module that reads the database
// exports a create<Name>(db, clock) factory: routes pass the real ones, tests
// pass createTestDb() and a fixed clock.
export {
  type Clock,
  createTaskStore,
  type Db,
  type TaskStore,
} from "./lib/task-store.server";
export type {
  BoardTask,
  WeekOfActivity,
} from "./lib/task-activity.server";
