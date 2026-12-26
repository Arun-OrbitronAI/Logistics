// PROTOTYPE, throwaway: fakes the framework-owned data hook per Placement
// (fetch on mount, manual refresh, last refreshed time, stale data after a failed refresh).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type Forced = "natural" | "loading" | "empty" | "error" | "mixed";

export type Controls = {
  forced: Forced;
  revoked: Set<string>;
};

export const ControlsContext = createContext<Controls>({
  forced: "natural",
  revoked: new Set(),
});
export const useControls = () => useContext(ControlsContext);

export type DataState = {
  status: "loading" | "ready" | "empty" | "error";
  refreshing: boolean;
  refreshFailed: boolean;
  lastUpdated: number | null;
};

const MIXED: Array<Partial<DataState>> = [
  { status: "ready" },
  { status: "loading" },
  { status: "ready", refreshing: true },
  { status: "error" },
  { status: "ready", refreshFailed: true },
  { status: "empty" },
];

function forcedState(forced: Forced, index: number): Partial<DataState> | null {
  if (forced === "natural") return null;
  if (forced === "mixed") return MIXED[index % MIXED.length];
  return { status: forced };
}

/** One Placement's data, as the frame sees it. `index` picks its slot in the "mixed" preset. */
export function usePlacementData(placementId: string, index: number) {
  const { forced } = useControls();
  const [state, setState] = useState<DataState>({
    status: "loading",
    refreshing: false,
    refreshFailed: false,
    lastUpdated: null,
  });

  useEffect(() => {
    setState((s) => ({ ...s, status: "loading" }));
    const t = setTimeout(
      () =>
        setState({
          status: "ready",
          refreshing: false,
          refreshFailed: false,
          lastUpdated: Date.now() - 60_000 * (placementId.length % 4),
        }),
      400 + ((placementId.charCodeAt(placementId.length - 1) * 137) % 1400)
    );
    return () => clearTimeout(t);
  }, [placementId]);

  const refresh = useCallback(() => {
    setState((s) => ({
      ...s,
      refreshing: true,
      status: s.status === "error" ? "loading" : s.status,
    }));
    setTimeout(
      () =>
        setState({
          status: "ready",
          refreshing: false,
          refreshFailed: false,
          lastUpdated: Date.now(),
        }),
      900
    );
  }, []);

  const override = forcedState(forced, index);
  const merged: DataState = override
    ? {
        refreshing: false,
        refreshFailed: false,
        lastUpdated: Date.now() - 4 * 60_000,
        ...override,
        status: override.status ?? "ready",
      }
    : state;
  return { ...merged, refresh };
}

/** "Updated just now", "Updated 4 min ago": re-renders every 30 s. */
export function useSyncLabel(lastUpdated: number | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  if (lastUpdated == null) return "Loading…";
  const min = Math.floor((Date.now() - lastUpdated) / 60_000);
  return min < 1 ? "Updated just now" : `Updated ${min} min ago`;
}

export const clockTime = (t: number | null) =>
  t == null
    ? "—"
    : new Date(t).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

export const everyLabel = (s: number) =>
  s < 60 ? `every ${s}s` : `every ${s / 60} min`;
