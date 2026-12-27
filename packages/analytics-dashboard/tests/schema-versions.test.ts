// Every schema version's sample Dashboard document stays readable until the
// package's major version changes (ADR 0008; #26, "Any change to the
// persisted document shape is a breaking change").
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SCHEMA_VERSION } from "../src/document";
import { readDocument } from "../src/read-document";

const DIRECTORY = join(import.meta.dirname, "fixtures", "documents");

type Fixture = { packageMajor: number; document: { schemaVersion: number } };

const fixtures = readdirSync(DIRECTORY).map((file) => ({
  file,
  ...(JSON.parse(readFileSync(join(DIRECTORY, file), "utf8")) as Fixture),
}));

const { version } = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")
) as { version: string };
const packageMajor = Number(version.split(".")[0]);

describe("sample documents from each schema version", () => {
  it("include one from the current schema version", () => {
    expect(fixtures.map(({ document }) => document.schemaVersion)).toContain(
      SCHEMA_VERSION
    );
  });

  it.each(fixtures)(
    "$file is read and migrated to the current version, or the major version changed",
    ({ document, packageMajor: savedUnder }) => {
      if (savedUnder < packageMajor) return;

      expect(readDocument(document)).toMatchObject({
        schemaVersion: SCHEMA_VERSION,
        tabs: expect.arrayContaining([expect.anything()]),
      });
    }
  );
});
