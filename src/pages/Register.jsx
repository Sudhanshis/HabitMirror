import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signUp } from '../lib/supabase'

const PRIMARY = '#0D9488'

function strengthScore(password) {
  const p = String(password || '')
  if (!p) return { score: 0, label: 'Enter a password', color: 'bg-slate-700' }

  let score = 0
  const hasLower = /[a-z]/.test(p)
  const hasUpper = /[A-Z]/.test(p)
  const hasNumber = /[0-9]/.test(p)
  const hasSymbol = /[^A-Za-z0-9]/.test(p)

  // Length
  if (p.length >= 8) score += 1
  if (p.length >= 12) score += 1

  // Variety
  const variety = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length
  score += Math.min(2, variety) // cap contribution

  // Very common passwords get penalized lightly
  if (/password|123456|qwerty/i.test(p)) score = Math.max(0, score - 2)

  if (score <= 2) return { score, label: 'Weak', color: 'bg-red-500' }
  if (score <= 3) return { score, label: 'Good', color: 'bg-yellow-400' }
  return { score, label: 'Strong', color: 'bg-[#0D9488]' }
}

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

export default function Register() {
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const strength = useMemo(() => strengthScore(password), [password])
  const strengthWidth = `${Math.min(100, (strength.score / 5) * 100)}%`

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (password !== confirmPassword) {
        throw new Error('Passwords do not match')
      }
      if (!termsAccepted) {
        throw new Error('You must accept the terms to continue')
      }

      const data = await signUp({ fullName, email, password })

      // Mark onboarding as incomplete for the first-time path.
      localStorage.setItem('habitmirror_onboarding_completed', 'false')

      // If Supabase created a session immediately, take the user to onboarding.
      if (data?.session) {
        navigate('/onboarding')
        return
      }
      // If no session exists yet, continue with the normal flow by sending
      // the user to login (so they can authenticate and reach onboarding).
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow">
        <h1 className="mb-1 text-2xl font-semibold text-white">Register</h1>
        <p className="mb-6 text-sm text-slate-400">Create your Habit Mirror account.</p>

        {error ? (
          <div className="mb-4 rounded-md border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            label="Full name"
            name="full-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <InputField
            label="Email"
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-200">Password</div>
            <input
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
              type="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <div className="mt-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Password strength</span>
                <span className="font-medium text-slate-200">{strength.label}</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-slate-800">
                <div
                  className={`h-2 rounded-full ${strength.color}`}
                  style={{
                    width: strengthWidth,
                    backgroundColor: strength.label === 'Strong' ? PRIMARY : undefined,
                  }}
                />
              </div>
            </div>
          </label>
          <InputField
            label="Confirm password"
            type="password"
            name="confirm-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />

          <label className="flex items-start gap-3 text-sm text-slate-300">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[#0D9488]"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
            />
            <span>
              I agree to the Terms & Privacy Policy.
              <span className="text-slate-500"> (Replace with your real links.)</span>
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#0D9488] px-4 py-2 font-medium text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="mt-5 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-[#0D9488] hover:underline">
            Login
          </Link>
        </div>
      </div>
    </div>
  )
}

