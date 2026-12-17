import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 pb-8 animate-in fade-in duration-300">
      {/* Hero Banner Skeleton */}
      <div className="relative overflow-hidden rounded-2xl p-7 sm:p-10 border border-border/50 bg-card/60">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div className="space-y-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="flex-shrink-0 self-start sm:self-end">
            <Skeleton className="h-16 w-36 rounded-2xl" />
          </div>
        </div>
      </div>

      {/* Quick Links Skeleton */}
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 rounded-xl" />
        ))}
      </div>

      {/* Features Grid Skeleton */}
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col gap-3 rounded-2xl border border-border/60 p-5 bg-card/40"
            >
              <div className="flex items-start justify-between">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="space-y-2 mt-2">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-4/5" />
              </div>
              <div className="mt-4 pt-2">
                <Skeleton className="h-4 w-12" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Bar Skeleton */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Skeleton className="h-20 flex-1 rounded-2xl" />
        <Skeleton className="h-20 w-full sm:w-48 rounded-2xl" />
      </div>
    </div>
  );
}
