import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      closeButton
      duration={5000}
      gap={12}
      offset={20}
      visibleToasts={4}
      swipeDirections={["right", "left"]}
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
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
