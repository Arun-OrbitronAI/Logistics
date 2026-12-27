// A rule table: every combination of the dimensions (access level, Role,
// the thing acted on…) is one row, every action is one column, and each cell
// says what the rule must answer. `checkRuleTable` asks the real rule for
// every cell and lists each place the table and the rule disagree, and each
// combination the table leaves out or adds. Used by access-rules.test.ts.

export type Verdict = "allowed" | "denied";

export type RuleTable = {
  /** Each dimension, in column order, with every value it can take. */
  dimensions: Record<string, readonly string[]>;
  actions: readonly string[];
  /** One header line, then one line per row; cells separated by `|`. */
  expected: string;
};

type Row = { cells: Map<string, string> };

const cellsOf = (line: string) => line.split("|").map((cell) => cell.trim());

function parse(text: string): { header: string[]; rows: Row[] } {
  const [headerLine, ...lines] = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const header = cellsOf(headerLine ?? "");
  return {
    header,
    rows: lines.map((line) => {
      const cells = cellsOf(line);
      return {
        cells: new Map(header.map((name, i) => [name, cells[i] ?? ""])),
      };
    }),
  };
}

function product(lists: readonly (readonly string[])[]): string[][] {
  return lists.reduce<string[][]>(
    (combos, values) =>
      combos.flatMap((combo) => values.map((value) => [...combo, value])),
    [[]]
  );
}

/**
 * Every disagreement between the table and `decide`, as sentences. Empty
 * means the table is complete and the rule matches every cell.
 */
export function checkRuleTable(
  table: RuleTable,
  decide: (combination: string[], action: string) => Verdict
): string[] {
  const names = Object.keys(table.dimensions);
  const { header, rows } = parse(table.expected);
  const problems: string[] = [];
  const wantedHeader = [...names, ...table.actions];
  if (header.join("|") !== wantedHeader.join("|")) {
    return [
      `The header is "${header.join(" | ")}"; it must be "${wantedHeader.join(" | ")}".`,
    ];
  }
  const label = (combination: string[]) => combination.join(" · ");
  const rowFor = new Map(
    rows.map((row) => [
      label(names.map((name) => row.cells.get(name) ?? "")),
      row,
    ])
  );
  if (rowFor.size < rows.length) {
    problems.push("The table lists one combination twice.");
  }
  const combinations = product(Object.values(table.dimensions));
  const wanted = new Set(combinations.map(label));
  for (const key of rowFor.keys()) {
    if (!wanted.has(key))
      problems.push(`The table has a row nothing can reach: ${key}.`);
  }
  for (const combination of combinations) {
    const row = rowFor.get(label(combination));
    if (!row) {
      problems.push(`The table has no row for ${label(combination)}.`);
      continue;
    }
    for (const action of table.actions) {
      const expected = row.cells.get(action);
      const actual = decide(combination, action);
      if (expected !== actual) {
        problems.push(
          `${label(combination)} · ${action}: the table says ${expected}, the rule says ${actual}.`
        );
      }
    }
  }
  return problems;
}
