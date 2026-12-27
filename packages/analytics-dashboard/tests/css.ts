import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * The public tokens (ADR 0011): shadcn/ui's semantic colours, chart 1 to 5,
 * the radius and the font. The list a Product and a Widget author read.
 */
export const COLOR_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
].map((name) => `--ad-${name}`);

export const PUBLIC_TOKENS = [...COLOR_TOKENS, "--ad-radius", "--ad-font-sans"];

/** A file in the package's `src/`, as written. */
export function source(file: string): string {
  return readFileSync(`${root}src/${file}`, "utf8");
}

/** Every file in the package's `src/`, in its folders too, by path from `src/`. */
export function sourceFiles(): string[] {
  return readdirSync(`${root}src`, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(`${root}src`, join(entry.parentPath, entry.name)));
}

/**
 * The stylesheet as the build ships it: Tailwind's CLI with --minify, which
 * drops any selector the browser would reject.
 */
export function compiledStyles(): string {
  return execFileSync(
    "npx",
    ["tailwindcss", "-i", "src/styles.css", "--minify"],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  );
}

/**
 * The custom properties every rule with this selector declares. Whitespace in
 * the selector matches any whitespace, so `:root, .dark` finds a selector list
 * however it is wrapped.
 */
export function declarations(
  css: string,
  selector: string
): Map<string, string> {
  const escaped = selector
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s*");
  const found = new Map<string, string>();
  for (const [, body] of css.matchAll(
    new RegExp(`(?:^|[{};\\s])${escaped}\\s*\\{([^{}]*)\\}`, "g")
  )) {
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) {
      found.set(name, value.trim());
    }
  }
  return found;
}
