// @ts-check
// Deep-module enforcement for dependency-cruiser.
//
// Each package under the packages root is a DEEP MODULE: a lot of behaviour
// behind a small interface. A package's PUBLIC SURFACE is its ENTRY POINTS:
// the files at the package root. Implementation lives in SUBFOLDERS and is
// private (by convention `lib/` for implementation and `tests/` for tests,
// though any subfolder is private). A package may expose several small entry
// points (index.ts, client.ts, server.ts, …); prefer that over one giant
// barrel index.
//
// The only thing you should ever need to edit here is PACKAGES_ROOT.

/** Where packages live. One immediate child dir per package (flat, no nesting). */
const PACKAGES_ROOT = "app/modules";

// --- derived patterns (no need to edit) -------------------------------------
const R = PACKAGES_ROOT;
/**
 * A package's private internals: anything nested inside a package subfolder.
 * The package's root files are its entry points and are NOT matched here:
 * they stay importable from outside.
 */
const PACKAGE_INTERNALS = `^${R}/[^/]+/[^/]+/`;

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "entrypoint-boundary-from-app",
      comment:
        "App/root code may import a package's entry points (its root files), but nothing inside its subfolders.",
      severity: "error",
      from: { pathNot: `^${R}/` }, // importer is NOT inside any package
      to: { path: PACKAGE_INTERNALS },
    },
    {
      name: "entrypoint-boundary-across-packages",
      comment:
        "A package's own files import each other freely, but may reach OTHER packages only through their entry points, never their internals.",
      severity: "error",
      // importer is inside a package ($1), but is not a test file
      from: { path: `^${R}/([^/]+)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/`, // same package → intra-package freedom
      },
    },
    {
      name: "tests-through-entrypoints",
      comment:
        "A package's tests exercise it through its entry points like everyone else: they may import any package's entry points and their own tests/ fixtures, but never any package's internals, not even their own.",
      severity: "error",
      from: { path: `^${R}/([^/]+)/tests/` }, // a test file, in package $1
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/tests/`, // own tests/ fixtures → allowed
      },
    },
    {
      name: "tests-folder-is-private",
      comment:
        "A package's tests/ folder is reachable only from tests: nothing else may import fixtures.",
      severity: "error",
      from: { pathNot: `^${R}/[^/]+/tests/` }, // importer is not itself a test
      to: { path: `^${R}/[^/]+/tests/` },
    },
    {
      name: "no-circular",
      comment:
        "No dependency cycles. Scope to `^${R}/` if you want to allow cycles outside packages.",
      severity: "error",
      from: {},
      // A type-only cycle compiles away, so it is not one.
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },

    // --- Layering (optional, off by default) ----------------------------------
    // Interface-hiding controls HOW you import (through the entry points).
    // Layering controls WHICH packages may depend on which. Add your own rules
    // here, e.g.:
    //
    // {
    //   name: "ui-may-not-depend-on-billing",
    //   severity: "error",
    //   from: { path: `^${R}/ui/` },
    //   to:   { path: `^${R}/billing/` },
    // },

    {
      name: "modules-no-db-connection",
      comment:
        "A module never opens the database itself: it exports a create<Name>(db, clock) factory and app/lib/services.server.ts passes the real connection in (CODING_STANDARDS: code in a module takes its outside world from the caller). Importing types from drizzle-orm and ~/db/schema is fine.",
      severity: "error",
      from: { path: "^app/modules/" },
      to: { path: ["^app/db/index\\.ts$", "^node_modules/better-sqlite3/"] },
    },
    {
      name: "routes-no-db",
      comment:
        "A route gets its data through a module's entry point, never by querying the database itself (CODING_STANDARDS: a route does not query data a module owns). Wire modules to the database in app/lib/services.server.ts.",
      severity: "error",
      from: { path: "^app/(routes/|root\\.tsx$)" },
      to: { path: ["^app/db/", "^node_modules/(drizzle-orm|better-sqlite3)/"] },
    },
    {
      name: "components-no-db-connection",
      comment:
        "Components ship to the browser, so they may not open the database connection: it pulls better-sqlite3 into the client bundle and breaks hydration. Get data through a loader instead.",
      severity: "error",
      from: { path: "^app/components/" },
      to: {
        path: ["^app/db/index\\.ts$", "^node_modules/better-sqlite3/"],
      },
    },
    {
      name: "framework-no-host",
      comment:
        "The analytics dashboard package is a framework any Product installs, so it may not import from app/: the host imports the package, never the reverse (ADR 0005).",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^app/" },
    },
    {
      name: "server-code-no-components",
      comment:
        "Modules and app/lib hold data and logic; components depend on them, never the reverse. A type a component and a module share lives in the module.",
      severity: "error",
      from: { path: "^app/(modules|lib)/" },
      to: { path: "^app/components/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Type-only imports count: a server file that imports a component's type
    // still depends on the component.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    },
  },
};
