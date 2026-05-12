import { Link } from "@tanstack/react-router";
import { HardDrive } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useStorageStatus, formatBytes } from "@/hooks/use-storage-quota";

export function StorageMeter({ compact = false }: { compact?: boolean }) {
  const { status } = useStorageStatus();
  if (!status?.ok) return null;

  const pct = Math.min(100, Math.round((status.used_bytes / Math.max(1, status.limit_bytes)) * 100));
  const tone = pct >= 95 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-primary";

  if (compact) {
    return (
      <Link to="/storage" className="block">
        <div className="rounded-lg border bg-card p-3 hover:bg-accent transition">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-medium"><HardDrive className="h-3.5 w-3.5" /> স্টোরেজ</span>
            <span className="text-muted-foreground">{formatBytes(status.used_bytes)} / {status.limit_mb} MB</span>
          </div>
          <Progress value={pct} className="h-1.5" indicatorClassName={tone} />
        </div>
      </Link>
    );
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-primary" />
            <span className="font-semibold text-sm">স্টোরেজ ব্যবহার</span>
          </div>
          <Link to="/storage"><Button size="sm" variant="ghost">ম্যানেজ</Button></Link>
        </div>
        <Progress value={pct} className="h-2" indicatorClassName={tone} />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{formatBytes(status.used_bytes)} ব্যবহৃত · {status.file_count} ফাইল</span>
          <span>সীমা: {status.limit_mb} MB</span>
        </div>
        {pct >= 80 && (
          <p className="text-xs text-amber-600">
            {pct >= 95 ? "স্টোরেজ প্রায় পূর্ণ! পুরনো ফাইল মুছুন।" : "স্টোরেজ ৮০%+ ব্যবহৃত হয়েছে।"}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
