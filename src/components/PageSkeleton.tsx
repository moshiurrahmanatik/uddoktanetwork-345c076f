/** Generic page-level skeleton placeholder. Use during route data load. */
export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-fade-in" aria-busy="true">
      <div className="space-y-2">
        <div className="skeleton h-7 w-1/3 rounded-md" />
        <div className="skeleton h-4 w-1/2 rounded" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-24 rounded-xl" />
        ))}
      </div>
      <div className="space-y-2 rounded-xl border border-border/60 p-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <div className="skeleton h-3.5 rounded" style={{ width: `${55 + ((i * 13) % 35)}%` }} />
              <div className="skeleton h-3 rounded" style={{ width: `${30 + ((i * 17) % 40)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
