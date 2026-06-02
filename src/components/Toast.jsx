export default function Toast({ message, onClose }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-4 z-50"
    >
      <div className="pointer-events-auto rounded-xl border border-emerald-800 bg-emerald-950/70 px-4 py-3 text-sm text-emerald-100 shadow-lg backdrop-blur">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-lg">✓</div>
          <div className="flex-1">{message}</div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-emerald-100/80 hover:text-emerald-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

