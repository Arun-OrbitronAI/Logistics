/**
 * The scripts `npm run check` runs, in order, from package.json's scripts.
 *
 * A guard joins the check by its name alone: every `lint:*` or `check:*`
 * script runs, in package.json order, between the typecheck and the tests.
 * Adding one is a new line in package.json, not an edit to a shared `check`
 * line, so two pull requests that each add a guard do not conflict.
 *
 * The fixed steps keep their place: formatting and the typecheck first, then
 * the guards, then the slow steps, with the browser test last.
 *
 * `skip` leaves out steps by name, for a caller that knows another run does
 * them. CI skips none.
 */
const FIRST = ["format:check", "typecheck"];
const LAST = ["test", "test:mutation", "check:package", "test:e2e"];
const GUARD = /^(lint|check):/;

export function checkSteps(
  scripts: Record<string, string>,
  skip: readonly string[] = []
): string[] {
  const names = Object.keys(scripts);
  const missing = [...FIRST, ...LAST].filter((name) => !(name in scripts));
  if (missing.length > 0) {
    throw new Error(`package.json has no ${missing.join(", ")} script.`);
  }
  const guards = names.filter(
    (name) => GUARD.test(name) && !FIRST.includes(name) && !LAST.includes(name)
  );
  const steps = [...FIRST, ...guards, ...LAST];
  const unknown = skip.filter((name) => !steps.includes(name));
  if (unknown.length > 0) {
    throw new Error(`The check has no ${unknown.join(", ")} step to skip.`);
  }
  return steps.filter((name) => !skip.includes(name));
}
