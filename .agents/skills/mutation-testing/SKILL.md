---
name: mutation-testing
description: Reading a Stryker mutation report from JSON — list the surviving mutants and locate each one in the source. Use after `npm run test:mutation`, or when asked which mutants survived.
---

# Reading a mutation report

`npm run test:mutation` mutates the lines your branch changed in `app/modules/` (or every line of the paths you name), and fails if any mutant survives: `thresholds.break` in `stryker.conf.mjs` is 100. It writes three files below `reports/`, which `.gitignore` excludes. Read the report:

- `reports/mutation/mutation.json` — **the report**, and the file to query.
- `reports/mutation/mutation.html` — the same data, for a person to open in a browser.
- `reports/stryker-incremental.json` — the incremental **cache**. Same shape, but it carries results merged from earlier runs, so a mutant in it may be stale. Leave it to Stryker.

Incremental mode adds the files of earlier runs to each run, so the report can list files you did not change. Their results were reused, not rerun. Act on the survivors in the files your change touches.

## The survivors

Every run, start here:

```bash
jq -r '.files | to_entries[] | .key as $file | .value.mutants[]
       | select(.status == "Survived" or .status == "NoCoverage")
       | "\($file):\(.location.start.line):\(.location.start.column)  \(.mutatorName)  ->  \(.replacement)"' \
  reports/mutation/mutation.json
```

Each line is one change to the source that the suite stayed green through. `replacement` is the mutated code, and `location.start` is where it goes. To see the original, read those lines of the file, or the copy the report keeps in `.files[<path>].source`.

## The statuses

`status` decides whether a mutant is yours to act on:

| Status                                    | Meaning                                                             |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `Survived`                                | A test ran the mutated code and passed. **Act on it.**              |
| `NoCoverage`                              | No test ran the mutated code at all. **Act on it.**                 |
| `Killed`, `Timeout`                       | A test caught the change. `statusReason` holds the failure message. |
| `CompileError`, `RuntimeError`, `Ignored` | Stryker could not test the mutant. Not a signal about your tests.   |

Other fields on a mutant: `id`, `killedBy` (test ids), `coveredBy`, `testsCompleted`. Test ids resolve against `.testFiles`.

## Acting on a survivor

A survivor is a review comment on the **test**, not on the implementation: the behaviour changed and the suite did not notice. For each one, tighten a test, through the module's `index.ts`, until it fails against `replacement`.

If that behaviour is truly unspecified, accept the mutant: put `// Stryker disable next-line <mutatorName>: <why>` on the line above it, and name it in the PR.

Done when `npm run test:mutation` exits 0, with every survivor in the files you changed killed or accepted.
