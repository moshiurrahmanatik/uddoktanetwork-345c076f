import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

/**
 * Global route transition indicator.
 * - Animated gradient progress bar (NProgress-style) at the top.
 * - Soft floating pill with animated dots.
 * - Auto-completes smoothly when navigation settles.
 */
export function RouteLoader() {
  const status = useRouterState({ select: (s) => s.status });
  const isLoading = status === "pending";

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isLoading) {
      if (hideRef.current) clearTimeout(hideRef.current);
      setVisible(true);
      setProgress(8);
      // Trickle towards ~85%
      timerRef.current && clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setProgress((p) => {
          if (p >= 85) return p;
          const inc = p < 30 ? 8 : p < 60 ? 4 : 1.5;
          return Math.min(85, p + inc);
        });
      }, 180);
    } else {
      timerRef.current && clearInterval(timerRef.current);
      setProgress(100);
      hideRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 350);
    }
    return () => {
      timerRef.current && clearInterval(timerRef.current);
    };
  }, [isLoading]);

  if (!visible) return null;

  return (
    <>
      {/* Top progress bar */}
      <div className="fixed left-0 right-0 top-0 z-[100] h-[3px] overflow-hidden bg-transparent">
        <div
          className="h-full rounded-r-full shadow-[0_0_12px_rgba(45,165,90,0.7)] transition-[width] duration-300 ease-out"
          style={{
            width: `${progress}%`,
            background:
              "linear-gradient(90deg, #2da55a 0%, #34d399 40%, #6366f1 70%, #ec4899 100%)",
          }}
        />
        <div className="pointer-events-none absolute inset-0 animate-[routeprog_1.4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      </div>

      {/* Floating pill */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex items-center gap-2 rounded-full border border-white/10 bg-black/70 px-3.5 py-2 text-xs font-medium text-white shadow-2xl backdrop-blur-md animate-fade-in">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600" />
        </span>
        <span>লোড হচ্ছে</span>
        <span className="inline-flex gap-0.5">
          <Dot delay="0ms" />
          <Dot delay="150ms" />
          <Dot delay="300ms" />
        </span>
      </div>
    </>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="h-1 w-1 animate-bounce rounded-full bg-white/80"
      style={{ animationDelay: delay, animationDuration: "1s" }}
    />
  );
}

/** Full-page centered loader for use in suspense / first paint. */
export function PageSpinner({ label = "লোড হচ্ছে…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 animate-fade-in">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 rounded-full border-4 border-primary/15" />
        <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary border-r-primary/60" />
        <div
          className="absolute inset-2 animate-spin rounded-full border-2 border-transparent border-b-primary/50"
          style={{ animationDirection: "reverse", animationDuration: "1.4s" }}
        />
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
