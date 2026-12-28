// The tasks module, client-safe entry point: rules and the shared
// normalisation. The database side is in index.server.ts.
export {
  type Actor,
  BOARD_LIMIT,
  COUNTS_BY_OWNER_LIMIT,
  canChangeTask,
  isDone,
  MAX_OPEN_TASKS,
  normalizeTitle,
  PAGE_SIZE,
  TITLE_MAX_LENGTH,
  titleSchema,
  WEEKS_OF_ACTIVITY,
} from "./lib/task-rules";
export { TaskError } from "./lib/errors";
