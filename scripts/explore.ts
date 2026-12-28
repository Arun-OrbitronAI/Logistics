/**
 * Bombadil's exploration of the reference host: `npm run test:explore`.
 *
 * Seeds its own database, builds and serves the host as production does,
 * then lets Bombadil click, type and navigate through it for a time limit,
 * checking the properties in `scripts/explore/spec.ts` in every state. Exits
 * with Bombadil's status: 0 when no property failed.
 *
 *     npm run test:explore                         # 10 minutes
 *     EXPLORE_TIME_LIMIT=2m npm run test:explore
 *
 * It runs nightly and on the release pull request, not on every pull
 * request: see docs/agents/explore.md.
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  bombadilArgs,
  EXPLORE_TRACE,
  hostEnvironment,
  origin,
  timeLimit,
} from "./explore/plan";

const env = { ...process.env, ...hostEnvironment() };

function run(command: string, args: string[]): void {
  const { status } = spawnSync(command, args, { env, stdio: "inherit" });
  if (status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed (exit ${status}).`);
  }
}

/** Wait until the host answers its sign-in page, for up to a minute. */
async function waitForHost(server: ChildProcess): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`The host exited (code ${server.exitCode}).`);
    }
    try {
      if ((await fetch(origin())).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The host did not answer ${origin()} within a minute.`);
}

const limit = timeLimit(process.env.EXPLORE_TIME_LIMIT);
run("npm", ["run", "db:seed"]);
run("npm", ["run", "build"]);
mkdirSync(dirname(EXPLORE_TRACE), { recursive: true });

const server = spawn("npm", ["run", "start"], {
  env,
  stdio: "inherit",
  detached: true,
});
let status = 1;
try {
  await waitForHost(server);
  status =
    spawnSync(
      "npx",
      [
        "--no-install",
        "bombadil",
        ...bombadilArgs("scripts/explore/spec.ts", limit),
      ],
      { env, stdio: "inherit" }
    ).status ?? 1;
} finally {
  // `npm run start` runs the server in a child: end the whole group.
  if (server.pid) process.kill(-server.pid, "SIGTERM");
}
process.exit(status);
