export default function ProfileLoading() {
  return (
    <div className="animate-pulse">
      {/* Breadcrumb skeleton */}
      <div className="mb-4 h-4 w-48 rounded bg-gray-200 dark:bg-gray-700" />

      {/* Name skeleton */}
      <div className="mt-3 mb-8">
        <div className="mb-3 h-10 w-64 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="flex gap-2">
          {[60, 40].map((w) => (
            <div
              key={w}
              className="h-6 rounded-full bg-gray-200 dark:bg-gray-700"
              style={{ width: w }}
            />
          ))}
        </div>
      </div>

      {/* Totals skeleton */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card rounded-xl border p-4 shadow-sm">
            <div className="mb-2 h-3 w-20 rounded bg-gray-200 dark:bg-gray-700" />
            <div className="h-8 w-24 rounded bg-gray-200 dark:bg-gray-700" />
          </div>
        ))}
      </div>

      {/* Results skeleton */}
      <div className="mb-3 h-6 w-32 rounded bg-gray-200 dark:bg-gray-700" />
      <div className="rounded-md border">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex justify-between border-b px-4 py-4 last:border-0">
            <div className="h-4 w-40 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-4 w-20 rounded bg-gray-100 dark:bg-gray-800" />
          </div>
        ))}
      </div>
    </div>
  );
}
