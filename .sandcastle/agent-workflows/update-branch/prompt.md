You are keeping pull request #{{PR_NUMBER}} (branch `{{BRANCH}}`) current
with `main` in this repository's software factory.

The workflow ran `git merge origin/main` on the branch, and the merge stopped
on conflicts. `git status` lists them. Finish the merge.

- Keep the intent of both sides. The branch builds one ticket. `main` has
  merged other tickets since the branch started. Read
  `git log --oneline HEAD..origin/main` and the commits that touched each
  conflicted file, on both sides, before you choose.
- When `main` moved or renamed code that the branch changed, carry the
  branch's change to where the code now lives.
- When `main` moved a test the branch also changed, keep one copy, in the
  place `main` chose.
- Change nothing beyond what the merge needs. Leave `.github/` untouched.
- Run `npm run check -- --skip test:mutation`. When it fails, fix the cause in
  the merge, or in a commit after it, and run it again until it passes. Leave
  mutation testing to CI, which runs it on the pushed merge: here it takes
  longer than one command may run, and before the merge is committed it also
  grades the lines `main` changed.
- Commit the merge with `git commit --no-edit`. When the pre-commit hook
  rejects it, fix the work and commit again. The hook stays as it is: no
  `--no-verify`, no edits to `.husky/`, `scripts/pre-commit.sh` or
  `core.hooksPath`.
- Finish with a clean working tree and no conflict markers.

If you find that the two sides truly disagree about what the code should do,
so that keeping both is not possible, do not choose. Run `git merge --abort`,
write the disagreement to /tmp/update-branch-stuck.md in a few sentences, and
stop. A person decides.
