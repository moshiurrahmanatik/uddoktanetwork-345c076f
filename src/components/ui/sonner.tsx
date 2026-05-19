import { useEffect } from "react";
import { Toaster as Sonner } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, Info, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Observes the sonner toast container and injects a live countdown chip
 * showing how long each toast will remain visible. Reads the toast's
 * --duration CSS variable (set by sonner) and the elapsed time from the
 * progress bar animation to compute remaining seconds.
 */
function ToastCountdownEnhancer() {
  useEffect(() => {
    const attach = (toast: HTMLElement) => {
      if (toast.dataset.countdownAttached === "1") return;
      toast.dataset.countdownAttached = "1";

      // Read total duration from sonner's inline style (--duration: "5000ms")
      const durStr = toast.style.getPropertyValue("--duration").trim();
      const totalMs = parseInt(durStr.replace("ms", ""), 10);
      if (!totalMs || Number.isNaN(totalMs)) return;

      const chip = document.createElement("span");
      chip.className = "toast-countdown-chip";
      chip.setAttribute("aria-hidden", "true");
      toast.appendChild(chip);

      const start = Date.now();
      let paused = false;
      let pausedAt = 0;
      let pausedTotal = 0;

      const tick = () => {
        if (!toast.isConnected) {
          clearInterval(timer);
          return;
        }
        const expanded = toast.getAttribute("data-expanded") === "true";
        const hovered = toast.matches(":hover");
        if ((expanded || hovered) && !paused) {
          paused = true;
          pausedAt = Date.now();
        } else if (!(expanded || hovered) && paused) {
          paused = false;
          pausedTotal += Date.now() - pausedAt;
        }
        const elapsed = (paused ? pausedAt : Date.now()) - start - pausedTotal;
        const remaining = Math.max(0, totalMs - elapsed);
        const secs = Math.ceil(remaining / 1000);
        chip.textContent = `${secs}s`;
      };
      tick();
      const timer = window.setInterval(tick, 250);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches?.("[data-sonner-toast]")) attach(node);
          node.querySelectorAll?.("[data-sonner-toast]").forEach((el) =>
            attach(el as HTMLElement),
          );
        });
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    document
      .querySelectorAll<HTMLElement>("[data-sonner-toast]")
      .forEach(attach);

    return () => observer.disconnect();
  }, []);

  return null;
}

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <>
      <Sonner
        className="toaster group"
        closeButton
        richColors
        duration={5000}
        swipeDirections={["right"]}
        icons={{
          success: (
            <span className="toast-icon-badge toast-icon-success">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          ),
          error: (
            <span className="toast-icon-badge toast-icon-error">
              <XCircle className="h-4 w-4" />
            </span>
          ),
          warning: (
            <span className="toast-icon-badge toast-icon-warning">
              <AlertTriangle className="h-4 w-4" />
            </span>
          ),
          info: (
            <span className="toast-icon-badge toast-icon-info">
              <Info className="h-4 w-4" />
            </span>
          ),
          loading: (
            <span className="toast-icon-badge toast-icon-loading">
              <Loader2 className="h-4 w-4 animate-spin" />
            </span>
          ),
        }}
        toastOptions={{
          closeButton: true,
          closeButtonAriaLabel: "বন্ধ করুন",
          classNames: {
            toast:
              "group toast toast-with-progress font-bornomala pr-11 pl-3 group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
            title: "font-bornomala",
            description: "group-[.toast]:text-muted-foreground font-bornomala",
            closeButton:
              "!right-2 !top-2 !left-auto !h-8 !w-8 !translate-x-0 !translate-y-0 !rounded-full !border !border-border !bg-background !text-foreground !opacity-100 !shadow-md transition-transform hover:!scale-105 hover:!bg-background",
            actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
            cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
          },
        }}
        {...props}
      />
      <ToastCountdownEnhancer />
    </>
  );
};

export { Toaster };
