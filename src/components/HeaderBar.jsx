import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDarkMode } from '../hooks/useDarkMode'

const PRIMARY = '#0D9488'

function IconSunMoon({ dark }) {
  // Minimal icon set; color follows currentColor.
  if (dark) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path
          d="M21 13.5A8.5 8.5 0 0 1 10.5 3a7 7 0 1 0 10.5 10.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function HeaderBar({ title, actions, showBack = false }) {
  const navigate = useNavigate()
  const { dark, toggleDarkMode } = useDarkMode()

  const headerActions = useMemo(() => {
    return (
      <div className="flex items-center gap-2">
        {/* Page-specific actions */}
        {actions}

        {/* Dark mode toggle */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className="inline-flex items-center justify-center rounded-md border border-slate-800 bg-slate-950/20 px-2 py-2 text-slate-200 transition hover:bg-slate-950/30 dark:border-slate-800 dark:bg-slate-100/10 dark:text-slate-100"
          aria-label="Toggle dark mode"
          style={PRIMARY ? { outlineColor: PRIMARY } : undefined}
        >
          <span className="text-slate-200" style={{ color: dark ? PRIMARY : undefined }}>
            <IconSunMoon dark={dark} />
          </span>
        </button>
      </div>
    )
  }, [actions, dark, toggleDarkMode])

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {showBack ? (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-md border border-slate-800 bg-slate-950/20 px-2 py-2 text-slate-200 transition hover:bg-slate-950/30"
            >
              ←
            </button>
          ) : null}
          <h1 className="truncate text-base font-semibold text-slate-900 dark:text-white">
            {title}
          </h1>
        </div>

        {headerActions}
      </div>
    </header>
  )
}

