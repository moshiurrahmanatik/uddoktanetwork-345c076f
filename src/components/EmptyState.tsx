import { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Inbox, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaTo?: string;
  ctaOnClick?: () => void;
  className?: string;
  children?: ReactNode;
};

export function EmptyState({ icon: Icon = Inbox, title, description, ctaLabel, ctaTo, ctaOnClick, className, children }: Props) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 px-6 py-12 text-center animate-fade-in", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 -z-10 rounded-full bg-primary/15 blur-2xl" />
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary animate-float">
          <Icon className="h-8 w-8" />
        </div>
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {(ctaTo || ctaOnClick) && ctaLabel && (
        <div className="mt-5">
          {ctaTo ? (
            <Button asChild><Link to={ctaTo}>{ctaLabel}</Link></Button>
          ) : (
            <Button onClick={ctaOnClick}>{ctaLabel}</Button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
