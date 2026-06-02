import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, signIn } from '../lib/supabase'

const PRIMARY = '#0D9488'

function InputField({ label, type = 'text', value, onChange, name }) {
  return (
    <label className="block">
      <div className="mb-1 text-sm font-medium text-slate-200">{label}</div>
      <input
        className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        autoComplete={name}
      />
    </label>
  )
}

export default function Login() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleEmailPassword(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await signIn({ email, password })
      // Post-login redirect is handled by the protected route guard.
      navigate('/')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleOAuth() {
    if (!supabase) {
      setError('Supabase is not configured. Check .env variables.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          // Callback route is handled by our app; returning to /login keeps things simple.
          redirectTo: `${window.location.origin}/login`,
        },
      })
      if (oauthError) throw oauthError
      // After redirect, the session will be detected and protected routes will navigate.
    } catch (err) {
      setError(err.message || 'Google sign-in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow">
        <h1 className="mb-1 text-2xl font-semibold text-white">Login</h1>
        <p className="mb-6 text-sm text-slate-400">
          Sign in with email/password or Google OAuth.
        </p>

        {error ? (
          <div className="mb-4 rounded-md border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleEmailPassword} className="space-y-4">
          <InputField
            label="Email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <InputField
            label="Password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="submit"
            disabled={loading}
          className="w-full rounded-md bg-[#0D9488] px-4 py-2 font-medium text-white transition hover:brightness-110 disabled:opacity-60"
            style={{ backgroundColor: PRIMARY }}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <div className="text-xs text-slate-500">or</div>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleOAuth}
          className="w-full rounded-md border border-slate-700 bg-slate-900 px-4 py-2 font-medium text-slate-100 transition hover:bg-slate-800 disabled:opacity-60"
        >
          Continue with Google
        </button>

        <div className="mt-5 flex justify-between text-sm">
          <Link to="/register" className="text-[#0D9488] hover:underline">
            Register
          </Link>
          <Link to="/reset-password" className="text-slate-300 hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>
    </div>
  )
}

