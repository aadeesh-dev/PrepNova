import { Skeleton } from "@/components/ui/skeleton";

export function ChatSidebarSkeleton() {
  return (
    <div className="flex flex-col h-full p-4 space-y-4">
      {/* New Chat Button Skeleton */}
      <Skeleton className="h-10 w-full rounded-xl" />

      {/* Section Header */}
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-3 w-20" />
      </div>

      {/* Conversation items */}
      <div className="space-y-2 flex-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 p-2.5 rounded-xl border border-border/40 bg-card/30"
          >
            <Skeleton className="h-4 w-4 rounded" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
