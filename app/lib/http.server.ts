import { data } from "react-router";
import { TaskError } from "~/modules/tasks";

/**
 * Runs a module call and turns a module failure into a thrown HTTP response
 * (CODING_STANDARDS: "Fail with a thrown response, not a return value").
 * Add each module's error class here as modules are added.
 */
export function orThrowResponse<T>(call: () => T): T {
  try {
    return call();
  } catch (error) {
    if (error instanceof TaskError)
      throw data(error.message, { status: error.status });
    throw error;
  }
}
