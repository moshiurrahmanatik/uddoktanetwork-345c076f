"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "vv-fixed z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { hideCloseButton?: boolean }
>(({ className, children, hideCloseButton, ...props }, ref) => {
  const startY = React.useRef<number | null>(null);
  const startX = React.useRef<number | null>(null);
  const startTime = React.useRef<number>(0);
  const activeDrag = React.useRef(false);
  const activeAxis = React.useRef<"x" | "y" | null>(null);
  const verticalDragAllowed = React.useRef(false);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const [dragX, setDragX] = React.useState(0);
  const [dragY, setDragY] = React.useState(0);

  const setRefs = React.useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
  }, [ref]);

  const onTouchStart = (e: React.TouchEvent) => {
    // Only start drag-to-close from the top handle area (first 64px), to avoid
    // hijacking content scroll and accidental closes.
    const el = contentRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetFromTop = e.touches[0].clientY - rect.top;
    verticalDragAllowed.current = offsetFromTop <= 64 && el.scrollTop <= 0;
    startY.current = e.touches[0].clientY;
    startX.current = e.touches[0].clientX;
    startTime.current = Date.now();
    activeDrag.current = false;
    activeAxis.current = null;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null || startX.current === null) return;
    const dy = e.touches[0].clientY - startY.current;
    const dx = e.touches[0].clientX - startX.current;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (!activeDrag.current) {
      const wantsRightSwipe = dx > 16 && absDx > absDy * 1.15;
      const wantsDownSwipe = verticalDragAllowed.current && dy > 12 && absDy >= absDx;
      if (!wantsRightSwipe && !wantsDownSwipe) return;
      activeAxis.current = wantsRightSwipe ? "x" : "y";
      activeDrag.current = true;
    }

    if (activeAxis.current === "x") {
      setDragX(Math.max(0, dx));
      setDragY(0);
      return;
    }

    if (dy > 0) setDragY(dy);
    else setDragY(0);
    setDragX(0);
  };
  const onTouchEnd = () => {
    const elapsed = Date.now() - startTime.current;
    const velocityX = dragX / Math.max(elapsed, 1);
    const velocityY = dragY / Math.max(elapsed, 1);
    const shouldCloseRight = activeAxis.current === "x" && (dragX > 160 || (dragX > 96 && velocityX > 0.65));
    const shouldCloseDown = activeAxis.current === "y" && (dragY > 180 || (dragY > 90 && velocityY > 0.6));

    if (shouldCloseRight || shouldCloseDown) {
      closeRef.current?.click();
    }
    setDragX(0);
    setDragY(0);
    startY.current = null;
    startX.current = null;
    activeDrag.current = false;
    activeAxis.current = null;
    verticalDragAllowed.current = false;
  };

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={setRefs}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={
          dragX > 0 || dragY > 0
            ? {
                transform: `translate3d(calc(-50% + ${dragX}px), calc(-50% + ${dragY}px), 0)`,
                opacity: Math.max(0.38, 1 - Math.max(dragX, dragY) / 420),
                transition: "none",
                willChange: "transform, opacity",
              }
            : undefined
        }
        className={cn(
          "fixed left-[calc(var(--visual-viewport-left)+50%)] top-[calc(var(--visual-viewport-top)+50%)] z-50 grid w-[calc(var(--visual-viewport-width)-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg max-h-[calc(var(--visual-viewport-height)-2rem)] overflow-y-auto overscroll-contain rounded-lg",
          className,
        )}
        {...props}
      >
        {children}
        {!hideCloseButton && (
          <DialogPrimitive.Close
            ref={closeRef}
            aria-label="বন্ধ করুন"
            className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border-2 border-border bg-background text-foreground shadow-lg backdrop-blur ring-offset-background transition-all hover:scale-105 hover:bg-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
