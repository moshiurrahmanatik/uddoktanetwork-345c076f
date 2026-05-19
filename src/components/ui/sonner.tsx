import { useEffect, useRef } from "react";
import { Toaster as Sonner } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, Info, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const DEFAULT_DURATION = 5000;

const Toaster = ({ ...props }: ToasterProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  // Inject a live countdown badge into every sonner toast.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = wrapRef.current;
    if (!root) return;

    const attachTimer = (toastEl: HTMLElement) => {
      if (toastEl.dataset.lvTimerAttached === "1") return;
      toastEl.dataset.lvTimerAttached = "1";

      const durationAttr = toastEl.getAttribute("data-duration");
      const duration = Number(durationAttr) > 0 ? Number(durationAttr) : DEFAULT_DURATION;
      if (!isFinite(duration) || duration <= 0 || duration > 60_000) return;

      const timer = document.createElement("span");
      timer.className = "lv-toast-timer";
      timer.setAttribute("aria-hidden", "true");
      toastEl.appendChild(timer);

      const start = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        const paused =
          toastEl.matches(":hover") ||
          toastEl.getAttribute("data-expanded") === "true" ||
          toastEl.getAttribute("data-swiping") === "true";
        if (paused) {
          // freeze: shift start so elapsed stays constant
          (tick as any)._lastNow = now;
          raf = requestAnimationFrame(tick);
          return;
        }
        const remaining = Math.max(0, duration - (now - start));
        const secs = Math.ceil(remaining / 1000);
        timer.textContent = `${secs}s`;
        if (remaining <= 0 || !toastEl.isConnected) {
          cancelAnimationFrame(raf);
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    const scan = (node: ParentNode) => {
      node.querySelectorAll<HTMLElement>("[data-sonner-toast].lv-toast").forEach(attachTimer);
    };

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const el = n as HTMLElement;
          if (el.matches?.("[data-sonner-toast]")) attachTimer(el);
          else scan(el);
        });
      }
    });

    // Sonner mounts its container on first toast; observe document body.
    mo.observe(document.body, { childList: true, subtree: true });
    scan(document.body);

    return () => mo.disconnect();
  }, []);

  return (
    <div ref={wrapRef}>
      <Sonner
        className="toaster group"
        closeButton
        duration={DEFAULT_DURATION}
        gap={12}
        offset={20}
        visibleToasts={4}
        swipeDirections={["right", "left"]}
        icons={{
          success: <CheckCircle2 strokeWidth={2.4} />,
          error: <XCircle strokeWidth={2.4} />,
          warning: <AlertTriangle strokeWidth={2.4} />,
          info: <Info strokeWidth={2.4} />,
          loading: <Loader2 className="lv-toast-spin" strokeWidth={2.4} />,
        }}
        toastOptions={{
          closeButton: true,
          closeButtonAriaLabel: "বন্ধ করুন",
          classNames: {
            toast: "lv-toast",
            title: "lv-toast-title",
            description: "lv-toast-desc",
            icon: "lv-toast-icon",
            closeButton: "lv-toast-close",
            actionButton: "lv-toast-action",
            cancelButton: "lv-toast-cancel",
            success: "lv-type-success",
            error: "lv-type-error",
            warning: "lv-type-warning",
            info: "lv-type-info",
            loading: "lv-type-loading",
          },
        }}
        {...props}
      />
    </div>
  );
};

export { Toaster };
