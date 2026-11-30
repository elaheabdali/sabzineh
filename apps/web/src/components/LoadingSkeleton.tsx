/**
 * Generic branded loading skeleton (Phase 11) shared by the panel
 * and account route segments while their server data streams in.
 */
export function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-5 py-8" aria-hidden="true">
      <div className="h-9 w-56 animate-pulse rounded-2xl bg-leaf-100" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-3xl bg-white shadow-card" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-white shadow-card" />
    </div>
  );
}
