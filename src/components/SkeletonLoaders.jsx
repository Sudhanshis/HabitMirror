export function SkeletonCard({ className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-950/40 p-4 animate-pulse ${className}`}>
      <div className="h-4 w-24 rounded bg-slate-700 mb-2"></div>
      <div className="h-8 w-32 rounded bg-slate-700"></div>
    </div>
  )
}

export function SkeletonChartCard() {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 animate-pulse">
      <div className="h-4 w-24 rounded bg-slate-700 mb-3"></div>
      <div className="h-64 w-full rounded bg-slate-700"></div>
    </div>
  )
}