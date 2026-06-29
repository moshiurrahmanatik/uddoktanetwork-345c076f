import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
};

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function ScanModal({ open, title, subtitle, onClose, children }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevActive = useRef<HTMLElement | null>(null);

  // Body scroll lock + hide app chrome (header/footer/bottom-nav)
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    const prevPadRight = body.style.paddingRight;
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.classList.add("scan-modal-open");
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
      body.style.paddingRight = prevPadRight;
      body.classList.remove("scan-modal-open");
    };
  }, [open]);

  // Focus management + trap + ESC
  useEffect(() => {
    if (!open) return;
    prevActive.current = document.activeElement as HTMLElement | null;
    const root = dialogRef.current;
    const firstFocus = root?.querySelector<HTMLElement>(FOCUSABLE);
    (firstFocus ?? root)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
      );
      if (nodes.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      prevActive.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="vv-fixed z-[100] flex items-center justify-center overflow-hidden bg-black/55 backdrop-blur-[1px]"
      style={{
        paddingTop: "max(0.625rem, env(safe-area-inset-top))",
        paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.625rem, env(safe-area-inset-left))",
        paddingRight: "max(0.625rem, env(safe-area-inset-right))",
      }}
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="flex w-full flex-col overflow-hidden rounded-2xl bg-card shadow-2xl outline-none ring-1 ring-border animate-scale-in"
        style={{
          width: "min(calc(var(--visual-viewport-width, 100vw) - 1.25rem), 42rem)",
          maxWidth: "100%",
          maxHeight: "min(calc(var(--visual-viewport-height, 100dvh) - 1.25rem), 680px)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-card px-3.5 py-2.5 sm:px-4 sm:py-3">
          <h2 className="min-w-0 truncate text-sm font-semibold sm:text-base">{title}</h2>
          <button
            onClick={onClose}
            className="shrink-0 rounded-full p-1.5 hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div
          className="vv-scroll-y min-h-0 flex-1 px-3.5 py-3 sm:px-4"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          {subtitle && (
            <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
