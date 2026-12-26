// PROTOTYPE, throwaway: stand-ins for the base Widgets' data views (no Recharts here).
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { Widget } from "./model";

const C = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
const DAYS = [12, 18, 15, 22, 19, 26, 24, 30, 28, 33, 29, 36];
const DAYS2 = [10, 14, 13, 18, 17, 21, 22, 25, 24, 28, 27, 31];
const CARRIERS = [
  ["Northline", 42],
  ["Bluewave", 35],
  ["Atlas", 28],
  ["Kestrel", 19],
] as const;
const STATUS = [
  ["In transit", 54],
  ["At hub", 21],
  ["Out for delivery", 15],
  ["Held", 10],
] as const;

const STATS: Record<string, { value: string; delta: number; goodUp: boolean }> =
  {
    "on-time": { value: "94.2%", delta: 1.8, goodUp: true },
    "open-shipments": { value: "1,284", delta: 6.4, goodUp: true },
    "late-shipments": { value: "37", delta: 12.1, goodUp: false },
    "freight-spend": { value: "$412k", delta: -3.2, goodUp: false },
  };

function Stat({ widget }: { widget: Widget }) {
  const s = STATS[widget.id] ?? STATS["on-time"];
  const bad = s.delta > 0 !== s.goodUp;
  const Arrow = s.delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex h-full flex-col justify-end gap-1">
      <div className="text-3xl font-semibold tabular-nums">{s.value}</div>
      <div
        className={`flex items-center gap-1 text-xs ${bad ? "text-destructive" : "text-muted-foreground"}`}
      >
        <Arrow className="size-3.5" aria-hidden />
        {s.delta > 0 ? "+" : ""}
        {s.delta}% vs last week
      </div>
    </div>
  );
}

const path = (pts: number[], max: number) =>
  pts
    .map((v, i) => `${(i / (pts.length - 1)) * 100},${40 - (v / max) * 38}`)
    .join(" ");

function Line({ area }: { area?: boolean }) {
  return (
    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      className="h-full w-full"
      aria-hidden
    >
      {area ? (
        <>
          <polygon
            points={`0,40 ${path(
              DAYS.map((v, i) => v + DAYS2[i]),
              70
            )} 100,40`}
            fill={C[1]}
            opacity={0.5}
          />
          <polygon
            points={`0,40 ${path(DAYS2, 70)} 100,40`}
            fill={C[0]}
            opacity={0.7}
          />
        </>
      ) : (
        <>
          <polyline
            points={path(DAYS, 40)}
            fill="none"
            stroke={C[0]}
            strokeWidth={1.2}
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={path(DAYS2, 40)}
            fill="none"
            stroke={C[1]}
            strokeWidth={1.2}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}

function Bars() {
  return (
    <div className="flex h-full items-end gap-3">
      {CARRIERS.map(([name, v], i) => (
        <div
          key={name}
          className="flex h-full flex-1 flex-col items-center gap-1"
        >
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t-sm"
              style={{ height: `${(v / 42) * 100}%`, background: C[i] }}
            />
          </div>
          <span className="truncate text-[10px] text-muted-foreground">
            {name}
          </span>
        </div>
      ))}
    </div>
  );
}

function Donut() {
  let acc = 0;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <svg viewBox="0 0 42 42" className="size-28" aria-hidden>
        {STATUS.map(([name, v], i) => {
          const el = (
            <circle
              key={name}
              cx="21"
              cy="21"
              r="15.9"
              fill="none"
              stroke={C[i]}
              strokeWidth="6"
              strokeDasharray={`${v} ${100 - v}`}
              strokeDashoffset={25 - acc}
            />
          );
          acc += v;
          return el;
        })}
      </svg>
      <ul className="grid w-full grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        {STATUS.map(([name, v], i) => (
          <li key={name} className="flex items-center gap-1.5 truncate">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: C[i] }}
            />
            {name} <span className="text-muted-foreground">{v}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Capacity() {
  const sites = [
    ["Rotterdam", 82],
    ["Leipzig", 64],
    ["Lyon", 91],
  ] as const;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      {sites.map(([name, v]) => (
        <div key={name} className="flex items-center gap-2 text-xs">
          <span className="w-20 truncate">{name}</span>
          <div className="h-2 flex-1 rounded-full bg-muted">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${v}%`,
                background: v > 90 ? "var(--destructive)" : C[2],
              }}
            />
          </div>
          <span className="w-8 text-right tabular-nums text-muted-foreground">
            {v}%
          </span>
        </div>
      ))}
    </div>
  );
}

const ROWS = Array.from({ length: 24 }, (_, i) => ({
  ref: `SH-${48210 + i * 7}`,
  carrier: CARRIERS[i % 4][0],
  lane: ["RTM → LEJ", "LYS → MAD", "HAM → WAW", "ANR → MIL"][i % 4],
  late: `${((i * 5) % 17) + 1} h`,
}));

function Table({ rows = ROWS }: { rows?: Array<Record<string, string>> }) {
  const [filter, setFilter] = useState("");
  const shown = rows.filter((r) =>
    Object.values(r).join(" ").toLowerCase().includes(filter.toLowerCase())
  );
  const cols = Object.keys(rows[0] ?? {});
  return (
    <div className="flex h-full flex-col gap-2">
      {rows.length > 6 && (
        <input
          aria-label="Filter rows"
          placeholder="Filter…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-7 w-48 rounded-md border bg-transparent px-2 text-xs"
        />
      )}
      <div className="min-h-0 flex-1 overflow-auto rounded-md border">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted text-left">
            <tr>
              {cols.map((c) => (
                <th key={c} className="px-2 py-1 font-medium capitalize">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={Object.values(r).join()} className="border-t">
                {cols.map((c) => (
                  <td key={c} className="px-2 py-1 tabular-nums">
                    {r[c]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const TABLE_FOR: Record<string, Array<Record<string, string>>> = {
  line: DAYS.map((v, i) => ({
    day: `Dec ${i + 14}`,
    created: String(v),
    delivered: String(DAYS2[i]),
  })),
  area: DAYS.map((v, i) => ({
    day: `Dec ${i + 14}`,
    road: String(v),
    rail: String(DAYS2[i]),
  })),
  bar: CARRIERS.map(([carrier, v]) => ({ carrier, shipments: String(v) })),
  pie: STATUS.map(([status, v]) => ({ status, share: `${v}%` })),
};

/** The data view a Widget draws. Charts carry their own Show table toggle (component state, never saved). */
export function WidgetBody({ widget }: { widget: Widget }) {
  const [asTable, setAsTable] = useState(false);
  if (widget.kind === "stat") return <Stat widget={widget} />;
  if (widget.kind === "table") return <Table />;
  if (widget.kind === "capacity") return <Capacity />;
  const chart = {
    line: <Line />,
    area: <Line area />,
    bar: <Bars />,
    pie: <Donut />,
  }[widget.kind];
  return (
    <div className="flex h-full flex-col gap-1">
      <button
        type="button"
        onClick={() => setAsTable((v) => !v)}
        className="self-end text-[11px] text-muted-foreground underline-offset-2 hover:underline"
      >
        {asTable ? "Show chart" : "Show table"}
      </button>
      <div className="min-h-0 flex-1">
        {asTable ? <Table rows={TABLE_FOR[widget.kind]} /> : chart}
      </div>
    </div>
  );
}

export function Skeleton({ widget }: { widget: Widget }) {
  return (
    <div
      className="flex h-full animate-pulse flex-col justify-end gap-2"
      aria-busy="true"
      aria-label="Loading"
    >
      {widget.kind === "stat" ? (
        <>
          <div className="h-8 w-24 rounded bg-muted" />
          <div className="h-3 w-32 rounded bg-muted" />
        </>
      ) : (
        <div className="h-full w-full rounded bg-muted" />
      )}
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm"
    >
      <p className="text-destructive">This widget couldn't load.</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border px-2.5 py-1 text-xs hover:bg-accent"
      >
        Retry
      </button>
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      No data
    </div>
  );
}
