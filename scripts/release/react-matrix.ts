/**
 * The React versions the release pull request tests the package against
 * (`npm run release:react-matrix`, ADR 0023): the newest 19.2 patch, the
 * floor of the package's `^19.2` peer range, and the newest stable 19.x.
 */

const STABLE = /^(\d+)\.(\d+)\.(\d+)$/;

/** A stable release's major, minor and patch. */
type Version = readonly [major: number, minor: number, patch: number];

function parts(version: string): Version | null {
  const match = STABLE.exec(version);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function newer(a: Version, b: Version) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function newest(
  versions: readonly string[],
  keep: (version: Version) => boolean
): string | null {
  let best: Version | null = null;
  for (const version of versions) {
    const parsed = parts(version);
    if (parsed && keep(parsed) && (best === null || newer(parsed, best))) {
      best = parsed;
    }
  }
  return best ? best.join(".") : null;
}

/**
 * From every published React version (`npm view react versions --json`),
 * the versions to test, oldest first and without repeats. Prereleases never
 * count. Throws when no 19.2 release is published, since the floor of the
 * range would go untested.
 */
export function reactMatrix(published: readonly string[]): string[] {
  const floor = newest(
    published,
    ([major, minor]) => major === 19 && minor === 2
  );
  if (floor === null) {
    throw new Error("No React 19.2 release is published.");
  }
  const latest = newest(published, ([major]) => major === 19) ?? floor;
  return floor === latest ? [floor] : [floor, latest];
}
