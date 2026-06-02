import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Dashboard from './Dashboard'
import Entries from './Entries'
import Analytics from './Analytics'
import Insights from './Insights'
import Goals from './Goals'
import Profile from './Profile'
import CategoryManagement from './CategoryManagement'
import Export from './Export'
import Login from './Login'
import Onboarding from './Onboarding'
import Register from './Register'
import ResetPassword from './ResetPassword'
import HabitLayout from '../components/HabitLayout'

const ONBOARDING_KEY = 'habitmirror_onboarding_completed'

function getOnboardingCompleted() {
  try {
    const v = localStorage.getItem(ONBOARDING_KEY)
    // Default to "completed" so existing users land on /dashboard unless onboarding
    // was explicitly marked incomplete (e.g. after first registration).
    if (v === null) return true
    return v === 'true'
  } catch {
    return false
  }
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow">
        <div className="text-center text-sm text-slate-400">Loading...</div>
      </div>
    </div>
  )
}

function RedirectForAuth({ children, loadingSession, session }) {
  if (loadingSession) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  const [session, setSession] = useState(null)
  const [loadingSession, setLoadingSession] = useState(true)

  useEffect(() => {
    let mounted = true

    async function init() {
      if (!supabase) {
        setSession(null)
        setLoadingSession(false)
        return
      }

      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      setSession(data?.session ?? null)
      setLoadingSession(false)
    }

    init()

    if (!supabase) return () => {}

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => {
      mounted = false
      data?.subscription?.unsubscribe?.()
    }
  }, [])

  // Read on every render so onboarding completion toggles take effect immediately.
  const onboardingCompleted = getOnboardingCompleted()

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            loadingSession ? (
              <LoadingScreen />
            ) : session ? (
              <Navigate
                to={onboardingCompleted ? '/dashboard' : '/onboarding'}
                replace
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/login"
          element={
            loadingSession ? (
              <LoadingScreen />
            ) : session ? (
              <Navigate
                to={onboardingCompleted ? '/dashboard' : '/onboarding'}
                replace
              />
            ) : (
              <Login />
            )
          }
        />

        <Route
          path="/register"
          element={
            loadingSession ? (
              <LoadingScreen />
            ) : session ? (
              <Navigate
                to={onboardingCompleted ? '/dashboard' : '/onboarding'}
                replace
              />
            ) : (
              <Register />
            )
          }
        />

        <Route
          path="/reset-password"
          element={
            loadingSession ? (
              <LoadingScreen />
            ) : session ? (
              <Navigate
                to={onboardingCompleted ? '/dashboard' : '/onboarding'}
                replace
              />
            ) : (
              <ResetPassword />
            )
          }
        />

        <Route
          path="/onboarding"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? <Navigate to="/dashboard" replace /> : <Onboarding />}
            </RedirectForAuth>
          }
        />

        <Route
          path="/dashboard"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="dashboard">
                  <Dashboard />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/entries"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="entries">
                  <Entries />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/analytics"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="analytics">
                  <Analytics />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/insights"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="insights">
                  <Insights />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/goals"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="goals">
                  <Goals />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/profile"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="profile">
                  <Profile />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/categories"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="categories">
                  <CategoryManagement />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />

        <Route
          path="/export"
          element={
            <RedirectForAuth loadingSession={loadingSession} session={session}>
              {onboardingCompleted ? (
                <HabitLayout pageKey="export">
                  <Export />
                </HabitLayout>
              ) : (
                <Navigate to="/onboarding" replace />
              )}
            </RedirectForAuth>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
