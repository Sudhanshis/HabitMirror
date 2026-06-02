import { useEffect, useMemo, useState } from 'react'
import { DarkModeContext } from './darkModeContext'

export function DarkModeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('habitmirror_dark_mode') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    // Tailwind's `darkMode: 'class'` expects a `dark` class on the root element.
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('habitmirror_dark_mode', dark ? 'true' : 'false')
    } catch {
      // Ignore storage errors
    }
  }, [dark])

  const value = useMemo(
    () => ({
      dark,
      toggleDarkMode: () => setDark((v) => !v),
      setDarkMode: setDark,
    }),
    [dark],
  )

  return (
    <DarkModeContext.Provider value={value}>
      {children}
    </DarkModeContext.Provider>
  )
}

