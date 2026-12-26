// PROTOTYPE, throwaway: floating bar that cycles `?variant=`. Hidden in production builds.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

export function PrototypeSwitcher({
  variants,
}: {
  variants: Array<{ key: string; name: string }>;
}) {
  const [params, setParams] = useSearchParams();
  const current = Math.max(
    0,
    variants.findIndex((v) => v.key === params.get("variant"))
  );
  const go = (step: number) => {
    const next = variants[(current + step + variants.length) % variants.length];
    setParams(
      (p) => {
        p.set("variant", next.key);
        return p;
      },
      { replace: true, preventScrollReset: true }
    );
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = document.activeElement;
      // Arrow keys belong to the page while focus is in it: tablists and keyboard drags use them.
      if (el && el !== document.body) return;
      // A keyboard drag can drop focus to <body> when the node moves: never switch mid-drag.
      if (document.querySelector("[data-dnd-dragging]")) return;
      go(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (import.meta.env.PROD) return null;
  const v = variants[current];
  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1 rounded-full bg-black px-1.5 py-1 text-sm text-white shadow-xl ring-1 ring-white/20">
      <button
        type="button"
        aria-label="Previous variant"
        onClick={() => go(-1)}
        className="rounded-full p-1.5 hover:bg-white/15"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-56 text-center font-medium">
        {v.key} <span className="text-white/60">({v.name})</span>
      </span>
      <button
        type="button"
        aria-label="Next variant"
        onClick={() => go(1)}
        className="rounded-full p-1.5 hover:bg-white/15"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
