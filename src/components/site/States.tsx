import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-40 rounded-md" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-dashed border-border p-10 text-center">
      <p className="font-mono text-sm text-primary">// empty</p>
      <p className="mt-2 font-semibold">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function ErrorState({
  title,
  hint,
  onRetry,
}: {
  title?: string;
  hint?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-md border border-destructive/50 bg-destructive/5 p-6 text-sm text-destructive">
      <p className="font-semibold">{title ?? "This didn't load."}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {hint ?? "Please check your connection or refresh to try again."}
      </p>
      {onRetry && (
        <Button type="button" size="sm" variant="outline" className="mt-3" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
