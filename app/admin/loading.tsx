export default function AdminRouteLoading() {
  return (
    <div className="space-y-4 p-2 animate-in fade-in duration-150">
      {/* Top Instant Progress Bar */}
      <div className="h-1 w-full rounded-full bg-sky-100 overflow-hidden">
        <div className="h-full w-2/3 bg-gradient-to-r from-sky-600 via-indigo-500 to-sky-600 animate-pulse" />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="space-y-2">
          <div className="h-5 w-48 rounded bg-slate-200 animate-pulse" />
          <div className="h-3.5 w-72 rounded bg-slate-100 animate-pulse" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-sky-100 animate-pulse" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs animate-pulse"
          />
        ))}
      </div>

      <div className="h-80 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs animate-pulse" />
    </div>
  )
}

