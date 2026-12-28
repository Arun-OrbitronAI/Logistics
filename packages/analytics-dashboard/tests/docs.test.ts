// The README and the six guides, as a Product developer reads them from the
// published package: every guide reached from the README, every link inside
// the package resolving, and every export of both entries explained.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as core from "@arun-orbitronai/analytics-dashboard";
import * as widgets from "@arun-orbitronai/analytics-dashboard/widgets";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const guides = readdirSync(join(root, "docs"))
  .filter((file) => file.endsWith(".md"))
  .map((file) => `docs/${file}`);
const pages = ["README.md", ...guides];

/** Every Markdown link's target in `text`, outside code blocks. */
function links(text: string): string[] {
  const prose = text.replace(/```[\s\S]*?```/g, "");
  return [...prose.matchAll(/\]\(([^)\s]+)\)/g)].map(([, target]) => target);
}

describe("the package's docs", () => {
  it("has six guides, each linked from the README", () => {
    const linked = links(read("README.md")).filter((target) =>
      target.startsWith("docs/")
    );

    expect(guides).toHaveLength(6);
    expect(new Set(linked)).toEqual(new Set(guides));
    for (const guide of guides) {
      expect(read(guide)).toMatch(/^# \S/);
      expect(links(read(guide))).toContain("../README.md");
    }
  });

  it("shows the README's example whole in Getting started", () => {
    const example = (page: string) =>
      read(page).match(/```tsx\n[\s\S]*?```/)?.[0];

    expect(example("README.md")).toBeDefined();
    expect(example("docs/getting-started.md")).toBe(example("README.md"));
  });

  it.each(pages)("links from %s only to files in the package", (page) => {
    const local = links(read(page)).filter(
      (target) => !/^[a-z]+:/.test(target)
    );

    for (const target of local) {
      const file = resolve(root, dirname(page), target.split("#")[0]);
      expect(relative(root, file), `${page} → ${target}`).not.toMatch(/^\.\./);
      expect(existsSync(file), `${page} → ${target}`).toBe(true);
    }
  });

  it.each([
    ["@arun-orbitronai/analytics-dashboard", core],
    ["@arun-orbitronai/analytics-dashboard/widgets", widgets],
  ])("names every value %s exports", (_entry, exports) => {
    const docs = pages.map(read).join("\n");
    const unexplained = Object.keys(exports).filter(
      (name) => !docs.includes(`\`${name}\``) && !docs.includes(`${name}(`)
    );

    expect(unexplained).toEqual([]);
  });
});
