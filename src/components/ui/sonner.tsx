import { Toaster as Sonner } from "sonner";
import { CheckCircle2, AlertTriangle, XCircle, Info, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const TOAST_DURATION = 5000;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group ud-toaster"
      closeButton
      duration={TOAST_DURATION}
      swipeDirections={["right"]}
      icons={{
        success: (
          <span className="ud-toast-icon ud-toast-icon--success">
            <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ),
        error: (
          <span className="ud-toast-icon ud-toast-icon--error">
            <XCircle className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ),
        warning: (
          <span className="ud-toast-icon ud-toast-icon--warning">
            <AlertTriangle className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ),
        info: (
          <span className="ud-toast-icon ud-toast-icon--info">
            <Info className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ),
        loading: (
          <span className="ud-toast-icon ud-toast-icon--loading">
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
          </span>
        ),
      }}
      toastOptions={{
        closeButton: true,
        closeButtonAriaLabel: "বন্ধ করুন",
        classNames: {
          toast: "ud-toast group toast pr-12",
          title: "ud-toast-title",
          description: "ud-toast-desc",
          icon: "ud-toast-icon-slot",
          closeButton: "ud-toast-close",
          actionButton: "ud-toast-action",
          cancelButton: "ud-toast-cancel",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
