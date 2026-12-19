# Development sign-in until real authentication

`/login` lists the seeded users and signs in as whichever one you pick, with
a signed cookie session (`app/lib/session.server.ts`). It lets people and
agents reach every page from the first day without an identity provider.

It is not authentication: anyone who can reach `/login` can be anyone. Replace
it, in a new ADR that supersedes this one, before the app holds real data or
faces the internet. Keep `requireUser(request)` as the one door every loader
and action goes through, so the replacement changes one file.

## Considered Options

- **An identity provider from day one** (OIDC, for example). Rejected for the
  template: it needs a tenant, secrets and a callback URL before the first
  page renders, and each project picks its own.

## Consequences

Sign-in and sessions are a one-way door (`docs/agents/merge-policy.md`), so
the change that replaces this always gets a careful human review.
