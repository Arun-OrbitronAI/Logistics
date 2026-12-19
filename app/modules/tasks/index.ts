// The tasks module, client-safe entry point: rules and the shared
// normalisation. The database side is in index.server.ts.
export {
  type Actor,
  canChangeTask,
  isDone,
  MAX_OPEN_TASKS,
  normalizeTitle,
  PAGE_SIZE,
  TITLE_MAX_LENGTH,
  titleSchema,
} from "./lib/task-rules";
export { TaskError } from "./lib/errors";
