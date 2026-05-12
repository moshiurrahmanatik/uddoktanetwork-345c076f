import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

/**
 * Minimal route transition indicator — a clean top progress bar.
 * Subtle, fast, and unobtrusive so users know a new page is loading
 * without anything boring or distracting on screen.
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
      setProgress(12);
      timerRef.current && clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setProgress((p) => {
          if (p >= 88) return p;
          const inc = p < 40 ? 10 : p < 70 ? 4 : 1.5;
          return Math.min(88, p + inc);
        });
      }, 180);
    } else {
      timerRef.current && clearInterval(timerRef.current);
      setProgress(100);
      hideRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 300);
    }
    return () => {
      timerRef.current && clearInterval(timerRef.current);
    };
  }, [isLoading]);

  if (!visible) return null;

  const showCenter = progress < 100;

  return (
    <>
      <div className="fixed left-0 right-0 top-0 z-[100] h-[3px] overflow-hidden bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-primary via-emerald-400 to-primary shadow-[0_0_12px_hsl(var(--primary)/0.7)] transition-[width,opacity] duration-300 ease-out"
          style={{
            width: `${progress}%`,
            opacity: progress >= 100 ? 0 : 1,
            backgroundSize: "200% 100%",
            animation: "shimmer-bar 1.6s linear infinite",
          }}
        />
        <style>{`@keyframes shimmer-bar{0%{background-position:0% 0}100%{background-position:200% 0}}`}</style>
      </div>

      {showCenter && (
        <div
          className="pointer-events-none fixed inset-0 z-[99] flex items-center justify-center animate-fade-in"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl glass px-6 py-5 shadow-elegant">
            <div className="relative h-12 w-12">
              <div className="absolute inset-0 rounded-full border-2 border-primary/15" />
              <div
                className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary border-r-primary/60"
                style={{ animationDuration: "0.8s" }}
              />
            </div>
            <p className="text-xs font-medium text-muted-foreground">লোড হচ্ছে…</p>
          </div>
        </div>
      )}
    </>
  );
}

/** Lightweight centered loader for suspense / first paint. */
export function PageSpinner({ label = "লোড হচ্ছে" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 animate-fade-in">
      <div className="relative h-10 w-10">
        <div className="absolute inset-0 rounded-full border-2 border-primary/15" />
        <div
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary"
          style={{ animationDuration: "0.9s" }}
        />
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
