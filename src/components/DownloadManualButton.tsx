import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DownloadManualButton() {
  const handleDownload = () => {
    // Add a class to body to trigger print-mode rendering
    document.body.classList.add("printing-manual");
    // Allow style to apply
    setTimeout(() => {
      window.print();
      // Cleanup after print dialog closes
      setTimeout(() => document.body.classList.remove("printing-manual"), 500);
    }, 50);
  };

  return (
    <Button onClick={handleDownload} variant="outline" className="gap-2">
      <Download className="h-4 w-4" />
      PDF ম্যানুয়াল ডাউনলোড
    </Button>
  );
}
