export default function Loading() {
  return (
    <main
      role="status"
      aria-label="Loading reviews"
      className="mx-auto max-w-7xl px-0 pb-10 lg:px-2"
    >
      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 overflow-hidden bg-white dark:bg-zinc-950 lg:grid-cols-[238px_minmax(0,1fr)] lg:rounded-xl lg:border lg:border-zinc-200 lg:dark:border-zinc-800">
        <aside className="hidden border-r border-zinc-200 px-4 py-5 dark:border-zinc-800 lg:block">
          <div className="h-4 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-10 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        </aside>

        <section className="min-w-0 px-4 py-7 pb-24 sm:px-8 lg:px-10 lg:pb-10">
          <div className="h-4 w-20 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-3 h-9 w-36 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-3 h-4 w-64 max-w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />

          <div className="mt-8 h-48 animate-pulse rounded-2xl border border-zinc-200/80 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60" />

          <div className="mt-9">
            <div className="h-6 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-40 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-40 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
            </div>
          </div>

          <div className="mt-10 border-t border-zinc-200 pt-8 dark:border-zinc-800">
            <div className="h-6 w-36 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div className="h-44 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-44 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
