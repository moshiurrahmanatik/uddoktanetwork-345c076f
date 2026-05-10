import { useState, useCallback, ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Options = {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
};

type Pending = Options & { resolve: (v: boolean) => void };

let externalConfirm: ((opts: Options) => Promise<boolean>) | null = null;

/** Imperative helper — call from anywhere: `await confirm({ title, destructive: true })`. */
export function confirm(opts: Options): Promise<boolean> {
  if (!externalConfirm) return Promise.resolve(window.confirm(opts.title || "নিশ্চিত?"));
  return externalConfirm(opts);
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const open = useCallback((opts: Options) => {
    return new Promise<boolean>((resolve) => setPending({ ...opts, resolve }));
  }, []);
  externalConfirm = open;

  const close = (value: boolean) => {
    if (!pending) return;
    pending.resolve(value);
    setPending(null);
  };

  return (
    <>
      {children}
      <AlertDialog open={!!pending} onOpenChange={(o) => { if (!o) close(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.title ?? "আপনি কি নিশ্চিত?"}</AlertDialogTitle>
            {pending?.description && (
              <AlertDialogDescription>{pending.description}</AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => close(false)}>
              {pending?.cancelText ?? "বাতিল"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => close(true)}
              className={pending?.destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            >
              {pending?.confirmText ?? "নিশ্চিত করুন"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
