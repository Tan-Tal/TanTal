import { Skeleton } from "@/components/ui/skeleton";

export function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className="h-40 rounded-md" />)}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-border p-10 text-center">
      <p className="font-mono text-sm text-primary">// empty</p>
      <p className="mt-2 font-semibold">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function ErrorState() {
  return <p className="rounded-md border border-destructive/50 p-6 text-sm text-destructive">This didn't load. Refresh the page to try again.</p>;
}
