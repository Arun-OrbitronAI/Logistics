// The tasks module, client-safe entry point: rules and the shared
// normalisation. The database side is in index.server.ts.
export {
  type Actor,
  BOARD_LIMIT,
  type BoardTask,
  COUNTS_BY_OWNER_LIMIT,
  canChangeTask,
  countedOwnerId,
  isDone,
  MAX_OPEN_TASKS,
  normalizeTitle,
  PAGE_SIZE,
  type TaskBoard,
  TITLE_MAX_LENGTH,
  titleSchema,
  type WeekOfActivity,
  WEEKS_OF_ACTIVITY,
} from "./lib/task-rules";
export { TaskError } from "./lib/errors";
