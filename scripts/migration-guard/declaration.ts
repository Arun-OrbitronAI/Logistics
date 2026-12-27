// A pull request may lose data on purpose (ADR 0016). It says so in its body,
// under a "## Data loss" heading, one bullet per table or column it loses:
//
//   ## Data loss
//
//   - `users.role`: replaced by access_level, copied first
//   - `sessions`: nobody reads it any more
//
// A bullet names a table (`sessions`: the table or its rows) or a column
// (`users.role`: the column or its values).
import type { Loss } from "./data-loss";

const HEADING = /^#{1,6}\s+data loss\s*$/i;
const ANY_HEADING = /^#{1,6}\s/;
const BULLET = /^\s*[-*+]\s+`?([\w.]+)`?/;

/** The tables and columns the body declares as lost. */
function declaredLosses(body: string): Set<string> {
  const declared = new Set<string>();
  let inSection = false;
  for (const line of body.split("\n")) {
    if (HEADING.test(line.trim())) {
      inSection = true;
    } else if (ANY_HEADING.test(line.trim())) {
      inSection = false;
    } else if (inSection) {
      const subject = BULLET.exec(line)?.[1];
      if (subject) declared.add(subject.toLowerCase());
    }
  }
  return declared;
}

/** The losses the body does not declare. */
export function undeclared(losses: Loss[], body: string): Loss[] {
  const declared = declaredLosses(body);
  return losses.filter((loss) => !declared.has(loss.subject.toLowerCase()));
}
