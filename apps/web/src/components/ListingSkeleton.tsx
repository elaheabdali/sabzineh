/**
 * Instant loading skeleton for listing pages (category / search):
 * shown by the segments' loading.tsx while the server re-renders
 * with new filter params, so a filter click always gives immediate
 * visual feedback instead of a frozen page.
 */
export function ListingSkeleton() {
  return (
    <div className="flex flex-col gap-6 py-8 lg:flex-row lg:items-start" aria-hidden="true">
      <div className="hidden w-64 shrink-0 animate-pulse flex-col gap-6 lg:flex">
        <div className="h-5 w-24 rounded-lg bg-cream-200" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 w-full rounded-lg bg-cream-100" />
          ))}
        </div>
        <div className="h-5 w-20 rounded-lg bg-cream-200" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-8 w-full rounded-lg bg-cream-100" />
          ))}
        </div>
      </div>
      <div className="grid min-w-0 flex-1 animate-pulse grid-cols-2 gap-4 md:grid-cols-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-3xl bg-white shadow-card">
            <div className="aspect-square w-full bg-cream-100" />
            <div className="flex flex-col gap-2 p-4">
              <div className="h-4 w-3/4 rounded bg-cream-200" />
              <div className="h-3 w-1/2 rounded bg-cream-100" />
              <div className="h-9 w-full rounded-xl bg-cream-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
