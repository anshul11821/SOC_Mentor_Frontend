/**
 * Skeleton loading primitives. Prefer these over a spinner so the loading state previews the shape of the content
 * that is about to arrive. The parent wrapper carries `animate-pulse`; individual blocks are just tinted rectangles.
 */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-md bg-slate-200/70 ${className}`} />;
}

/** A single card-shaped placeholder (a title, two text lines and a bar). */
export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-3 rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-full opacity-70" />
      <Skeleton className="h-3 w-4/5 opacity-70" />
      <Skeleton className="h-1.5 w-full rounded-full" />
    </div>
  );
}

/** A list placeholder: one bordered container of hairline rows, the shape of every record list in the app. */
export function SkeletonRows({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`animate-pulse divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white ${className}`} aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <Skeleton className="h-3.5 w-10" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3 opacity-70" />
          </div>
          <Skeleton className="h-3.5 w-24" />
        </div>
      ))}
    </div>
  );
}

/** A grid of card placeholders (no heading) - drop in where a page header is already shown. */
export function SkeletonCardGrid({
  cards = 6,
  className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
}: {
  cards?: number;
  className?: string;
}) {
  return (
    <div className={`animate-pulse ${className}`} aria-busy="true">
      {Array.from({ length: cards }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

/** A form-card placeholder (title + labelled inputs + button) - for auth / checkout screens. */
export function SkeletonForm({ fields = 3 }: { fields?: number }) {
  return (
    <div className="animate-pulse space-y-5 rounded-xl border border-slate-200 bg-white p-7" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-3 w-3/4 opacity-70" />
      </div>
      <div className="space-y-4">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-24 opacity-70" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

/** Generic content-page skeleton: heading + a responsive grid of card placeholders. */
export function PageSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div className="page-shell animate-pulse" aria-busy="true">
      <Skeleton className="mb-2 h-7 w-48" />
      <Skeleton className="mb-6 h-3.5 w-80 max-w-full opacity-70" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
