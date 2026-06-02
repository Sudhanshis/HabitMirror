import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useDarkMode } from '../hooks/useDarkMode'
import { useCurrency } from '../hooks/CurrencyContext'

const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
]

export default function Profile() {
  const navigate = useNavigate()
  const { dark, toggleDarkMode, setDarkMode } = useDarkMode()
  const { currency, updateCurrency } = useCurrency()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [user, setUser] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function loadProfile() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      try {
        const { data, error } = await supabase.auth.getUser()
        if (error) throw error

        const userData = data?.user
        setUser(userData)
      } catch (err) {
        setError(err.message || 'Failed to load profile')
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [])

  async function saveCurrency(newCurrency) {
    if (!supabase || !user) return

    setSaving(true)
    try {
      await updateCurrency(newCurrency)
    } catch (err) {
      setError(err.message || 'Failed to save currency')
    } finally {
      setSaving(false)
    }
  }

  async function saveDarkMode(newDark) {
    if (!supabase || !user) return

    try {
      const { error } = await supabase.auth.updateUser({
        data: { dark_mode: newDark }
      })
      if (error) throw error
      setDarkMode(newDark)
    } catch (err) {
      setError(err.message || 'Failed to save dark mode')
    }
  }

  async function deleteAccount() {
    if (!supabase) return

    const confirm1 = window.confirm('Are you sure you want to delete your account? This action cannot be undone.')
    if (!confirm1) return

    const confirm2 = window.confirm('This will permanently delete all your data. Type "DELETE" to confirm.')
    if (confirm2 && window.prompt('Type "DELETE" to confirm:') === 'DELETE') {
      try {
        // Delete all user data
        const { data: userData } = await supabase.auth.getUser()
        const userId = userData?.user?.id
        if (userId) {
          // Delete in order: entries, goals, categories (custom), then auth
          await supabase.from('waste_entries').delete().eq('user_id', userId)
          await supabase.from('goals').delete().eq('user_id', userId)
          await supabase.from('categories').delete().eq('user_id', userId)
        }

        // Sign out
        await supabase.auth.signOut()
        navigate('/login', { replace: true })
      } catch (err) {
        setError(err.message || 'Failed to delete account')
      }
    }
  }

  async function logout() {
    if (!supabase) return

    try {
      await supabase.auth.signOut()
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err.message || 'Failed to logout')
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="text-sm text-slate-400">Loading profile...</div>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
      {error && (
        <div className="mb-4 rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
        Profile
      </h2>

      {/* User Info */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Account</h3>
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-slate-600 dark:text-slate-400">Name: </span>
            <span className="text-slate-900 dark:text-white">
              {user?.user_metadata?.full_name || user?.user_metadata?.name || 'N/A'}
            </span>
          </div>
          <div>
            <span className="text-slate-600 dark:text-slate-400">Email: </span>
            <span className="text-slate-900 dark:text-white">{user?.email || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Currency */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Currency</h3>
        <select
          value={currency}
          onChange={(e) => saveCurrency(e.target.value)}
          disabled={saving}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          {CURRENCIES.map(curr => (
            <option key={curr.code} value={curr.code}>
              {curr.symbol} {curr.name} ({curr.code})
            </option>
          ))}
        </select>
      </div>

      {/* Dark Mode */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Appearance</h3>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={dark}
            onChange={(e) => saveDarkMode(e.target.checked)}
            className="rounded"
          />
          <span className="text-sm text-slate-900 dark:text-white">Dark Mode</span>
        </label>
      </div>

      {/* Links */}
      <div className="mb-6 space-y-3">
        <button
          onClick={() => navigate('/categories')}
          className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-left text-sm text-slate-900 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
        >
          📂 Manage Categories
        </button>
        <button
          onClick={() => navigate('/export')}
          className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-left text-sm text-slate-900 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
        >
          📤 Export Data
        </button>
      </div>

      {/* Actions */}
      <div className="space-y-3">
        <button
          onClick={logout}
          className="w-full rounded-md bg-slate-200 px-4 py-2 text-sm text-slate-900 hover:bg-slate-300 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
        >
          Logout
        </button>
        <button
          onClick={deleteAccount}
          className="w-full rounded-md bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600"
        >
          Delete Account
        </button>
      </div>
    </section>
  )
}

