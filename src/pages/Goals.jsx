import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCurrency } from '../hooks/CurrencyContext'

const PRIMARY = '#0D9488'

function toYYYYMMDD(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function startOfWeek(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day
  return new Date(date.setDate(diff))
}

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addWeeks(d, weeks) {
  const date = new Date(d)
  date.setDate(date.getDate() + weeks * 7)
  return date
}

function addMonths(d, months) {
  const date = new Date(d)
  date.setMonth(date.getMonth() + months)
  return date
}

export default function Goals() {
  const { formatCurrency } = useCurrency()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentGoal, setCurrentGoal] = useState(null)
  const [currentTotal, setCurrentTotal] = useState(0)
  const [streak, setStreak] = useState(0)
  const [milestones, setMilestones] = useState({
    firstEntry: false,
    firstWeekUnderGoal: false,
    firstMonthUnderGoal: false,
  })
  const [pastGoals, setPastGoals] = useState([])
  const [editing, setEditing] = useState(false)
  const [editAmount, setEditAmount] = useState('')

  const now = useMemo(() => new Date(), [])
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  async function fetchGoalsData() {
    if (!supabase) {
      setError('Supabase is not configured.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data: userData } = await supabase.auth.getUser()
      const user = userData?.user
      if (!user) throw new Error('Not logged in')

      // Current goal
      const { data: goals, error: goalErr } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .limit(1)

      if (goalErr) throw goalErr
      const goal = goals?.[0] || null
      setCurrentGoal(goal)

      // Current month total
      const monthStart = startOfMonth(now)
      const monthStartStr = toYYYYMMDD(monthStart)
      const monthEndStr = toYYYYMMDD(now)

      const { data: entries, error: entriesErr } = await supabase
        .from('waste_entries')
        .select('amount')
        .eq('user_id', user.id)
        .gte('entry_date', monthStartStr)
        .lte('entry_date', monthEndStr)

      if (entriesErr) throw entriesErr
      const total = (entries || []).reduce((sum, e) => sum + Number(e.amount || 0), 0)
      setCurrentTotal(total)

      // Streak: consecutive weeks under weekly goal
      if (goal) {
        const target = Number(goal.target_amount || goal.target_value || goal.amount || 0)
        const weeklyTarget = target / 4 // approximate

        let streakCount = 0
        let checkDate = startOfWeek(now)

        while (true) {
          const weekStart = checkDate
          const weekEnd = addWeeks(checkDate, 1)
          weekEnd.setDate(weekEnd.getDate() - 1)

          const weekStartStr = toYYYYMMDD(weekStart)
          const weekEndStr = toYYYYMMDD(weekEnd)

          const { data: weekEntries } = await supabase
            .from('waste_entries')
            .select('amount')
            .eq('user_id', user.id)
            .gte('entry_date', weekStartStr)
            .lte('entry_date', weekEndStr)

          const weekTotal = (weekEntries || []).reduce((sum, e) => sum + Number(e.amount || 0), 0)

          if (weekTotal < weeklyTarget) {
            streakCount++
            checkDate = addWeeks(checkDate, -1)
          } else {
            break
          }
        }

        setStreak(streakCount)
      }

      // Milestones
      const { data: allEntries, error: allErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date')
        .eq('user_id', user.id)
        .order('entry_date', { ascending: true })

      if (allErr) throw allErr

      const hasEntries = (allEntries || []).length > 0
      setMilestones(prev => ({ ...prev, firstEntry: hasEntries }))

      // First week under goal: check if any week was under
      if (goal && hasEntries) {
        const target = Number(goal.target_amount || goal.target_value || goal.amount || 0)
        const weeklyTarget = target / 4

        const weeks = new Map()
        for (const e of allEntries) {
          const weekStart = startOfWeek(new Date(e.entry_date))
          const key = toYYYYMMDD(weekStart)
          weeks.set(key, (weeks.get(key) || 0) + Number(e.amount || 0))
        }

        const hasWeekUnder = Array.from(weeks.values()).some(w => w < weeklyTarget)
        setMilestones(prev => ({ ...prev, firstWeekUnderGoal: hasWeekUnder }))
      }

      // First month under goal
      if (goal && hasEntries) {
        const target = Number(goal.target_amount || goal.target_value || goal.amount || 0)

        const months = new Map()
        for (const e of allEntries) {
          const date = new Date(e.entry_date)
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
          months.set(key, (months.get(key) || 0) + Number(e.amount || 0))
        }

        const hasMonthUnder = Array.from(months.values()).some(m => m < target)
        setMilestones(prev => ({ ...prev, firstMonthUnderGoal: hasMonthUnder }))
      }

      // Past goals
      const { data: past, error: pastErr } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', false)
        .order('created_at', { ascending: false })

      if (pastErr) throw pastErr
      setPastGoals(past || [])

    } catch (err) {
      setError(err.message || 'Failed to load goals')
    } finally {
      setLoading(false)
    }
  }

  async function saveGoal() {
    if (!supabase) return

    try {
      const { data: userData } = await supabase.auth.getUser()
      const user = userData?.user
      if (!user) throw new Error('Not logged in')

      const amount = Number(editAmount)
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Please enter a valid amount')
      }

      if (currentGoal) {
        // Update
        const { error } = await supabase
          .from('goals')
          .update({ target_amount: amount })
          .eq('id', currentGoal.id)

        if (error) throw error
      } else {
        // Insert
        const { error } = await supabase
          .from('goals')
          .insert({
            user_id: user.id,
            period: 'monthly',
            target_amount: amount,
            start_date: new Date().toISOString().split('T')[0],
            is_active: true,
            })

        if (error) throw error
      }

      setEditing(false)
      setEditAmount('')
      fetchGoalsData()
    } catch (err) {
      setError(err.message || 'Failed to save goal')
    }
  }

  useEffect(() => {
    fetchGoalsData()
  }, [month, year])

  const target = currentGoal ? Number(currentGoal.target_amount || currentGoal.target_value || currentGoal.amount || 0) : 0
  const progressPercent = target > 0 ? Math.min(100, (currentTotal / target) * 100) : 0

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="text-sm text-slate-400">Loading goals...</div>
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

      <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
        Goals
      </h2>

      {/* Current Goal */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-slate-900 dark:text-white">
            {currentGoal ? 'Current Goal' : 'No Goal Set'}
          </h3>
          <button
            onClick={() => {
              setEditing(true)
              setEditAmount(String(target || ''))
            }}
            className="text-sm text-blue-500 hover:text-blue-700"
          >
            {currentGoal ? 'Edit' : 'Set Goal'}
          </button>
        </div>

        {!currentGoal && (
          <div className="text-center py-4">
            <div className="text-3xl mb-2">🎯</div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Set a monthly waste goal to track your progress.
            </p>
          </div>
        )}

        {currentGoal && (
          <>
            <div className="mb-2 text-sm text-slate-600 dark:text-slate-400">
              Target: {formatCurrency(target)}
            </div>
            <div className="mb-2 text-sm text-slate-600 dark:text-slate-400">
              Current: {formatCurrency(currentTotal)} ({progressPercent.toFixed(1)}%)
            </div>
            <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-3 rounded-full"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: PRIMARY,
                }}
              />
            </div>
          </>
        )}

        {editing && (
          <div className="mt-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Monthly Target <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              placeholder="Enter target amount"
              className={`w-full rounded-md border ${
                !editAmount ? 'border-red-500' : 'border-slate-300'
              } bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white`}
            />
            {!editAmount && (
              <p className="mt-1 text-xs text-red-500">Target amount is required</p>
            )}
            <div className="mt-2 flex gap-2">
              <button
                onClick={saveGoal}
                disabled={!editAmount}
                className="rounded-md bg-green-500 px-3 py-1 text-sm text-white disabled:opacity-50"
              >
                Save
              </button>
              <button
                onClick={() => setEditing(false)}
                className="rounded-md bg-gray-500 px-3 py-1 text-sm text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Streak */}
      {currentGoal && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-2">
            Streak
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {streak} consecutive weeks under your weekly goal
          </p>
        </div>
      )}

      {/* Milestones */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
          Milestones
        </h3>
        <div className="space-y-3">
          <div className={`flex items-center gap-3 ${milestones.firstEntry ? 'opacity-100' : 'opacity-50'}`}>
            <span className="text-2xl">{milestones.firstEntry ? '🏆' : '🔒'}</span>
            <span className="text-sm text-slate-900 dark:text-white">First Entry</span>
          </div>
          <div className={`flex items-center gap-3 ${milestones.firstWeekUnderGoal ? 'opacity-100' : 'opacity-50'}`}>
            <span className="text-2xl">{milestones.firstWeekUnderGoal ? '🏆' : '🔒'}</span>
            <span className="text-sm text-slate-900 dark:text-white">First Week Under Goal</span>
          </div>
          <div className={`flex items-center gap-3 ${milestones.firstMonthUnderGoal ? 'opacity-100' : 'opacity-50'}`}>
            <span className="text-2xl">{milestones.firstMonthUnderGoal ? '🏆' : '🔒'}</span>
            <span className="text-sm text-slate-900 dark:text-white">First Month Under Goal</span>
          </div>
        </div>
      </div>

      {/* Past Goals */}
      {pastGoals.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
            Goal History
          </h3>
          <div className="space-y-3">
            {pastGoals.map(goal => (
              <div key={goal.id} className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    {String(goal.period).padStart(2, '0')}/{goal.period_year}
                  </div>
                  <div className="text-xs text-slate-500">
                    Target: {formatCurrency(goal.target_amount || goal.target_value || goal.amount || 0)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}