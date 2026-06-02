import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOut } from '../lib/supabase'
import BottomNav from './BottomNav'
import HeaderBar from './HeaderBar'
import { useDarkMode } from '../hooks/useDarkMode'

const ONBOARDING_KEY = 'habitmirror_onboarding_completed'
const PRIMARY = '#0D9488'

function TitleByPage({ pageKey }) {
  switch (pageKey) {
    case 'dashboard':
      return 'Dashboard'
    case 'entries':
      return 'Entries'
    case 'analytics':
      return 'Analytics'
    case 'insights':
      return 'Insights'
    case 'goals':
      return 'Goals'
    case 'profile':
      return 'Profile'
    case 'categories':
      return 'Categories'
    case 'export':
      return 'Export'
    default:
      return 'Habit Mirror'
  }
}

export default function HabitLayout({ pageKey, children }) {
  const navigate = useNavigate()
  // Force rerender for sign-out button state.
  const [signOutLoading, setSignOutLoading] = useState(false)
  const { dark } = useDarkMode()

  const title = useMemo(() => <TitleByPage pageKey={pageKey} />, [pageKey])

  const handleSignOut = useCallback(async () => {
    setSignOutLoading(true)
    try {
      await signOut()
      localStorage.removeItem(ONBOARDING_KEY)
      navigate('/login', { replace: true })
    } catch {
      // Keep placeholder; actual error handling can be added later.
    } finally {
      setSignOutLoading(false)
    }
  }, [navigate])

  const actions = useMemo(() => {
    if (pageKey === 'profile') {
      return (
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signOutLoading}
          className="rounded-md bg-[#0D9488] px-3 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
          style={{ backgroundColor: PRIMARY }}
        >
          {signOutLoading ? 'Signing out...' : 'Sign out'}
        </button>
      )
    }

    if (pageKey === 'dashboard') {
      // Dashboard uses its own FAB for adding entries.
      return null
    }

    if (pageKey === 'entries') {
      return (
        <button
          type="button"
          onClick={() => alert('New entry flow goes here.')}
          className="rounded-md bg-[#0D9488] px-3 py-2 text-sm font-medium text-white transition hover:brightness-110"
          style={{ backgroundColor: PRIMARY }}
        >
          + New Entry
        </button>
      )
    }

    if (pageKey === 'analytics') {
      return (
        <button
          type="button"
          onClick={() => alert('Analytics export goes here.')}
          className="rounded-md border border-[#0D9488]/40 bg-[#0D9488]/10 px-3 py-2 text-sm font-medium text-[#0D9488] transition hover:bg-[#0D9488]/15"
          style={{ color: PRIMARY }}
        >
          Export
        </button>
      )
    }

    if (pageKey === 'insights') {
      return (
        <button
          type="button"
          onClick={() => alert('Refresh insights goes here.')}
          className="rounded-md border border-[#0D9488]/40 bg-[#0D9488]/10 px-3 py-2 text-sm font-medium text-[#0D9488] transition hover:bg-[#0D9488]/15"
          style={{ color: PRIMARY }}
        >
          Refresh
        </button>
      )
    }

    return null
  }, [handleSignOut, pageKey, signOutLoading])

  return (
    <div
      className={[
        'min-h-screen',
        'bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100',
      ].join(' ')}
    >
      <HeaderBar title={title} actions={actions} />
      <main className="mx-auto max-w-4xl px-4 pt-4 pb-24 lg:pb-6">{children}</main>
      <BottomNav />
      {/* Keep dark mode provider impact visible without changing page-specific CSS */}
      <div className="hidden" data-dark={dark ? 'true' : 'false'} />
    </div>
  )
}

