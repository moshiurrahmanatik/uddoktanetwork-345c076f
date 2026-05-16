import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      closeButton
      richColors
      duration={5000}
      swipeDirections={["right"]}
      toastOptions={{
        closeButton: true,
        closeButtonAriaLabel: "বন্ধ করুন",
        classNames: {
          toast:
            "group toast toast-with-progress pr-11 group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          closeButton:
            "!right-2 !top-2 !left-auto !h-8 !w-8 !translate-x-0 !translate-y-0 !rounded-full !border !border-border !bg-background !text-foreground !opacity-100 !shadow-md transition-transform hover:!scale-105 hover:!bg-background",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
