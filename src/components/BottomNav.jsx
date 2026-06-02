import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

const PRIMARY = '#0D9488'

function NavItem({ label, icon, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex flex-col items-center justify-center gap-1 rounded-md px-1 py-1 text-xs font-medium transition',
        active
          ? 'text-[#0D9488] dark:text-[#0D9488] bg-[#0D9488]/10'
          : 'text-slate-500 hover:text-slate-300 dark:text-slate-400 dark:hover:text-slate-200',
      ].join(' ')}
      aria-current={active ? 'page' : undefined}
      style={active ? { color: PRIMARY } : undefined}
    >
      <span style={active ? { color: PRIMARY } : undefined}>{icon}</span>
      <span className="leading-none">{label}</span>
    </button>
  )
}

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  const pathname = location.pathname

  const tabs = useMemo(
    () => [
      {
        key: 'dashboard',
        label: 'Dashboard',
        path: '/dashboard',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-6v-7H10v7H4a1 1 0 0 1-1-1V10.5Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      {
        key: 'entries',
        label: 'Entries',
        path: '/entries',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M8 6h13M8 12h13M8 18h13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        key: 'analytics',
        label: 'Analytics',
        path: '/analytics',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 19V5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M8 19v-6M12 19V9M16 19v-4M20 19V7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        key: 'insights',
        label: 'Insights',
        path: '/insights',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M9 18h6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M10 22h4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M8.5 14.5C6.5 12.5 6 10 6 8a6 6 0 1 1 12 0c0 2-.5 4.5-2.5 6.5-.8.8-1 1.3-1 2H9.5c0-.7-.2-1.2-1-2Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      {
        key: 'goals',
        label: 'Goals',
        path: '/goals',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      {
        key: 'profile',
        label: 'Profile',
        path: '/profile',
        icon: (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M20 21a8 8 0 0 0-16 0"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
    ],
    [],
  )

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/80 p-2 backdrop-blur lg:static lg:bg-transparent lg:p-0 lg:backdrop-blur-0 dark:border-slate-800 dark:bg-slate-950/70"
      style={{ boxShadow: '0 -10px 30px rgba(0,0,0,0.05)' }}
    >
      <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-1">
        {tabs.map((t) => (
          <NavItem
            key={t.key}
            label={t.label}
            icon={t.icon}
            active={pathname === t.path}
            onClick={() => navigate(t.path)}
          />
        ))}
      </div>
    </nav>
  )
}

