import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { resetPassword } from '../lib/supabase'

export default function ResetPassword() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      await resetPassword(email)
      setSuccess('If your email exists, a reset link has been sent.')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err) {
      setError(err.message || 'Failed to send reset link')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow">
        <h1 className="mb-1 text-2xl font-semibold text-white">Reset password</h1>
        <p className="mb-6 text-sm text-slate-400">
          Enter your email and we will send you a reset link.
        </p>

        {error ? (
          <div className="mb-4 rounded-md border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="mb-4 rounded-md border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-200">
            {success}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-200">Email</div>
            <input
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#0D9488] px-4 py-2 font-medium text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
        </form>

        <div className="mt-5 text-sm">
          Remembered your password?{' '}
          <Link to="/login" className="text-[#0D9488] hover:underline">
            Back to login
          </Link>
        </div>
      </div>
    </div>
  )
}

