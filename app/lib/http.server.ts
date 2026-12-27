import { data } from "react-router";
import { DashboardError } from "~/modules/dashboards";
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
    if (error instanceof DashboardError)
      throw data(error.body, { status: error.status });
    throw error;
  }
}
