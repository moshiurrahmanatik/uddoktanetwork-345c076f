import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * Global route transition indicator + smooth fade for page content.
 * Renders a top progress bar while any route is loading.
 */
export function RouteLoader() {
  const status = useRouterState({ select: (s) => s.status });
  const isLoading = status === "pending";
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (isLoading) {
      setShow(true);
    } else {
      const t = setTimeout(() => setShow(false), 250);
      return () => clearTimeout(t);
    }
  }, [isLoading]);

  if (!show) return null;

  return (
    <>
      {/* Top progress shimmer bar */}
      <div className="fixed left-0 right-0 top-0 z-[100] h-0.5 overflow-hidden">
        <div className="h-full w-full origin-left animate-[routeprog_1.2s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-[color:var(--primary)] to-transparent" />
      </div>
      {/* Subtle floating spinner badge */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex items-center gap-2 rounded-full bg-card/90 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-elegant backdrop-blur-sm animate-fade-in">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        লোড হচ্ছে…
      </div>
    </>
  );
}

/** Full-page centered loader for use in suspense / first paint. */
export function PageSpinner({ label = "লোড হচ্ছে…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 animate-fade-in">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-4 border-primary/20" />
        <div className="absolute inset-0 h-12 w-12 animate-spin rounded-full border-4 border-transparent border-t-primary" />
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
