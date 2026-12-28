# Giving the agent a browser

This is how you drive a page in the app, and ask it questions.

It uses [agent-browser](https://github.com/vercel-labs/agent-browser), a CLI
built for exactly this — one command per action, an answer on stdout.

## Once, per machine

```bash
npm install -g agent-browser
agent-browser install
```

## Asking your own question

Start the app with `npm run dev` first. The examples below use
`http://localhost:5173`, the dev server's default address — if `npm run dev`
printed a different one, use that. Wait for it with
`until curl -s localhost:5173 >/dev/null; do sleep 1; done` rather than a
fixed sleep.

A screenshot is pixels. To verify a fix you need a yes or a no, so read the
DOM:

```bash
agent-browser open http://localhost:5173/

# What does the page say?
agent-browser get text h1

# Is the heading there?
agent-browser is visible h1

# Did anything break?
agent-browser errors
agent-browser console
```

The commands worth knowing: `open`, `click`, `fill`,
`find <role|text|label|placeholder> …`, `wait`, `get text|html|attr|count|url`,
`is visible|enabled|checked`, `eval`, `snapshot` (the accessibility tree, with
refs), `screenshot`, `console`, `errors`, `close`. `agent-browser --help` has
the rest.

**Ask the page, do not ask the person.** A change you have not looked at is a
change you are reporting on trust.

Screenshots are PR evidence: a before and an after for a change that shows in
the UI. Save them under `.scratch/` (for example
`agent-browser screenshot ./.scratch/after.png`). `.scratch/` is git-ignored:
never commit a screenshot. Reference each one in the body by its path, such
as `![after](./.scratch/after.png)`, and pass the file with `--attach`:
`gh pr create --attach ./.scratch/after.png` uploads it and rewrites the
reference to its URL. `gh pr edit`, `gh pr comment` and `gh issue comment` take
`--attach` too. Write the agent run cost from `/usage`.

In a factory run (`docs/agents/factory.md`), save screenshots to
`/tmp/evidence/` and reference them by absolute path. The workflow attaches
them and writes the cost from the run itself.

`.github/workflows/pr-body.yml` fails while a `<to be added>` cost or a
`<!-- screenshot: … -->` placeholder is left in the body.

## Signing in

Every page past the home page needs a user in the session. The development
sign-in page lists the seeded Users; click one:

```bash
agent-browser open http://localhost:5173/login
agent-browser find role button click --name "Mo Member"
agent-browser wait --url "**/tasks"
```

`npm run db:seed` on a fresh database gives these Users:

| id  | User       | Access level | Roles               | Dashboard                                          |
| --- | ---------- | ------------ | ------------------- | -------------------------------------------------- |
| 1   | Ada Admin  | admin        | none                | one empty Tab; only the StatCards to add           |
| 2   | Mo Member  | member       | Operations          | saved: My week (one revoked Placement), Operations |
| 3   | Sam Member | member       | Operations, Finance | the Operations and Finance Template Tabs           |
| 4   | Fay Member | member       | Finance             | the Finance Template Tab                           |

`/states` shows every state a Widget's Frame draws, and needs no sign-in.

`scripts/seed.ts` has the rest of the starting data. Reseed before you test
something that depends on it: `npm run db:seed`.

## Gotchas

**Hydration lags "networkidle".** A button is in the server HTML before React
attaches its `onClick`, so the first click can be a silent no-op. Poll for the
click's effect and click again, rather than waiting a fixed time.

**Vite re-optimizes on the first load.** On a fresh checkout, the first page
load discovers dependencies Vite has not pre-bundled, and pushes a full-page
reload a moment after the response has finished. Absorb it once against a
throwaway load before the real loop; otherwise it lands mid-interaction and
every click after it hits a page that is already navigating away.

**A bare `.scratch/…` path is read as a selector.** `screenshot` takes
`[selector] [path]`, so `agent-browser screenshot .scratch/after.png` treats
`.scratch` as a CSS class, ignores the path, and saves to
`~/.agent-browser/tmp/screenshots/` instead. Start the path with `./` or give
an absolute path: `agent-browser screenshot ./.scratch/after.png`.

**Global install needs write access to npm's prefix.** If `npm prefix -g` is
`/usr/local`, `npm install -g agent-browser` fails with `EACCES` unless it runs
with `sudo`. `agent-browser install` (the Chrome download, about 190 MB) does
not need `sudo`: it goes to `~/.agent-browser/browsers/`.

**Start the dev server with `--strictPort`.** `npm run dev -- --strictPort`
fails if 5173 is taken, instead of quietly moving to 5174 while your commands
still open 5173.

**Close the browser when you are done.** `agent-browser close` stops the
browser it launched; it keeps running between commands otherwise.
