import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCurrency } from '../hooks/CurrencyContext'
import { SkeletonCard, SkeletonChartCard } from '../components/SkeletonLoaders'
import AddEntrySheet from '../components/AddEntrySheet'
import Toast from '../components/Toast'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const PRIMARY = '#0D9488'
const TOAST_SUCCESS_MESSAGE = 'Entry saved successfully!'


function pad2(n) {
  return String(n).padStart(2, '0')
}

function toYYYYMMDD(d) {
  const yyyy = d.getFullYear()
  const mm = pad2(d.getMonth() + 1)
  const dd = pad2(d.getDate())
  return `${yyyy}-${mm}-${dd}`
}

function startOfWeekMonday(d) {
  const date = new Date(d)
  const day = date.getDay() // 0=Sun..6=Sat
  const diff = (day === 0 ? -6 : 1 - day) // move to Monday
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date
}

function startOfDay(d) {
  const date = new Date(d)
  date.setHours(0, 0, 0, 0)
  return date
}

function addDays(d, days) {
  const date = new Date(d)
  date.setDate(date.getDate() + days)
  return date
}

function formatDateLong(d) {
  try {
    return d.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return d.toDateString()
  }
}

function firstNameFromUser(user) {
  const fullName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.fullName ||
    user?.user_metadata?.name ||
    ''
  const email = user?.email || ''
  const base = String(fullName || email)
  const first = base.trim().split(/\s+/)[0]
  return first || 'there'
}

function sumBy(entries) {
  return entries.reduce((acc, e) => acc + Number(e?.amount || 0), 0)
}

function pickGoalTarget(goalRow) {
  if (!goalRow) return null
  const candidate =
    goalRow.target_amount ??
    goalRow.targetAmount ??
    goalRow.target_value ??
    goalRow.targetValue ??
    goalRow.monthly_target ??
    goalRow.amount ??
    null
  if (candidate === null || candidate === undefined) return null
  const n = Number(candidate)
  return Number.isFinite(n) ? n : null
}

function dayLabel(d) {
  try {
    return d.toLocaleDateString('en-IN', { weekday: 'short' })
  } catch {
    return d.toDateString().slice(0, 3)
  }
}

export default function Dashboard() {
  const { formatCurrency } = useCurrency()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [firstName, setFirstName] = useState('there')
  const [todayTotal, setTodayTotal] = useState(0)
  const [weekTotal, setWeekTotal] = useState(0)
  const [monthTotal, setMonthTotal] = useState(0)

  const [goalTarget, setGoalTarget] = useState(null)
  const [goalProgressPct, setGoalProgressPct] = useState(0)

  const [lastEntries, setLastEntries] = useState([])
  const [chartLabels, setChartLabels] = useState([])
  const [chartValues, setChartValues] = useState([])

  const [addOpen, setAddOpen] = useState(false)
  const [toast, setToast] = useState(null)

  async function fetchDashboard() {
    if (!supabase) {
      setError('Supabase is not configured. Check .env variables.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data: userData, error: userErr } = await supabase.auth.getUser()
      if (userErr) throw userErr
      const user = userData?.user
      if (!user) throw new Error('You are not logged in.')

      setFirstName(firstNameFromUser(user))

      const now = new Date()
      const today = startOfDay(now)
      const todayStr = toYYYYMMDD(today)

      const weekStart = startOfWeekMonday(today)
      const weekStartStr = toYYYYMMDD(weekStart)

      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
      monthStart.setHours(0, 0, 0, 0)
      const monthStartStr = toYYYYMMDD(monthStart)

      const last7Start = addDays(today, -6)
      const last7StartStr = toYYYYMMDD(last7Start)

      // Fetch current month entries, for month total + goal context.
      const { data: monthEntriesRaw, error: monthErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, category_id')
        .eq('user_id', user.id)
        .gte('entry_date', monthStartStr)
        .lte('entry_date', todayStr)

      if (monthErr) throw monthErr
      const monthEntries = Array.isArray(monthEntriesRaw) ? monthEntriesRaw : []
      const monthTotalNum = sumBy(monthEntries)

      // Week + today totals.
      const { data: weekEntriesRaw, error: weekErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, category_id')
        .eq('user_id', user.id)
        .gte('entry_date', weekStartStr)
        .lte('entry_date', todayStr)

      if (weekErr) throw weekErr
      const weekEntries = Array.isArray(weekEntriesRaw) ? weekEntriesRaw : []
      const weekTotalNum = sumBy(weekEntries)

      const { data: todayEntriesRaw, error: todayErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, category_id')
        .eq('user_id', user.id)
        .eq('entry_date', todayStr)

      if (todayErr) throw todayErr
      const todayEntries = Array.isArray(todayEntriesRaw) ? todayEntriesRaw : []
      const todayTotalNum = sumBy(todayEntries)

      // Chart: last 7 days totals (including today).
      const { data: last7Raw, error: last7Err } = await supabase
        .from('waste_entries')
        .select('amount, entry_date')
        .eq('user_id', user.id)
        .gte('entry_date', last7StartStr)
        .lte('entry_date', todayStr)

      if (last7Err) throw last7Err
      const last7Entries = Array.isArray(last7Raw) ? last7Raw : []

      const dayMap = new Map()
      for (let i = 0; i < 7; i += 1) {
        const d = addDays(last7Start, i)
        dayMap.set(toYYYYMMDD(d), 0)
      }
      for (const e of last7Entries) {
        const key = String(e?.entry_date || '')
        if (!dayMap.has(key)) continue
        dayMap.set(key, dayMap.get(key) + Number(e?.amount || 0))
      }

      const labels = Array.from(dayMap.keys()).map((dateStr) =>
        dayLabel(new Date(`${dateStr}T00:00:00`)),
      )
      const values = Array.from(dayMap.values())

      // Goal: current month goal target_amount / target_value.
      const month = today.getMonth() + 1
      const year = today.getFullYear()
      const { data: goalsRaw, error: goalsErr } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .limit(1)

      if (goalsErr) throw goalsErr
      const goalRow = Array.isArray(goalsRaw) ? goalsRaw[0] : null
      const target = pickGoalTarget(goalRow)

      // Last 5 entries list
      const { data: last5Raw, error: last5Err } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, category_id')
        .eq('user_id', user.id)
        .order('entry_date', { ascending: false })
        .limit(5)

      if (last5Err) throw last5Err
      const last5 = Array.isArray(last5Raw) ? last5Raw : []

      const categoryIds = Array.from(
        new Set(
          last5
            .map((e) => e?.category_id)
            .filter((id) => id !== null && id !== undefined),
        ),
      ).map((id) => String(id))

      let categoryNameById = {}
      if (categoryIds.length > 0) {
        const { data: catsRaw } = await supabase
          .from('categories')
          .select('id, name')
          .in('id', categoryIds)

        if (Array.isArray(catsRaw)) {
          categoryNameById = catsRaw.reduce((acc, c) => {
            acc[String(c.id)] = String(c.name || c.id)
            return acc
          }, {})
        }
      }

      const formattedLastEntries = last5.map((e) => ({
        id: e.id ?? `${e.entry_date}-${e.category_id}-${e.amount}`,
        categoryName:
          categoryNameById[String(e.category_id)] || 'Uncategorized',
        amount: Number(e.amount || 0),
        entryDateStr: String(e.entry_date || ''),
      }))

      const progressPct =
        target && target > 0 ? Math.min(100, (monthTotalNum / target) * 100) : 0

      setTodayTotal(todayTotalNum)
      setWeekTotal(weekTotalNum)
      setMonthTotal(monthTotalNum)
      setGoalTarget(target)
      setGoalProgressPct(progressPct)

      setLastEntries(formattedLastEntries)
      setChartLabels(labels)
      setChartValues(values)
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  function handleAfterSaved() {
    setToast({ message: TOAST_SUCCESS_MESSAGE })
    fetchDashboard()
  }

  const todayLong = useMemo(() => formatDateLong(new Date()), [])

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-950/30 p-5">
        <div className="mb-4 h-8 w-64 rounded bg-slate-700 animate-pulse"></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 mb-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <SkeletonChartCard />
          </div>
          <div className="lg:col-span-2">
            <SkeletonChartCard />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-950/30 p-5">
      {error ? (
        <div className="mb-4 rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm text-slate-400">Welcome back</div>
          <h2 className="text-2xl font-semibold text-white">
            {firstName}, your Habit Mirror dashboard
          </h2>
          <div className="mt-1 text-sm text-slate-400">{todayLong}</div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <div className="text-sm text-slate-400">Today</div>
          <div className="mt-1 text-2xl font-semibold text-white">
            {formatCurrency(todayTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Waste total</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <div className="text-sm text-slate-400">This Week</div>
          <div className="mt-1 text-2xl font-semibold text-white">
            {formatCurrency(weekTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Waste total</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <div className="text-sm text-slate-400">This Month</div>
          <div className="mt-1 text-2xl font-semibold text-white">
            {formatCurrency(monthTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Waste total</div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm text-slate-400">
              Goal progress (current month)
            </div>
            <div className="mt-1 text-base font-semibold text-white">
              {goalTarget ? `${formatCurrency(monthTotal)} / ${formatCurrency(goalTarget)}` : 'No goal set'}
            </div>
          </div>
          <div className="text-sm text-slate-400">{goalTarget ? `${Math.round(goalProgressPct)}%` : ''}</div>
        </div>

        <div className="mt-3 h-3 w-full rounded-full bg-slate-800">
          <div
            className="h-3 rounded-full"
            style={{
              width: `${goalProgressPct}%`,
              backgroundColor: PRIMARY,
            }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
            <div className="text-sm font-medium text-slate-100">Last 5 entries</div>
            <div className="mt-3 space-y-2">
              {lastEntries.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-3xl mb-2">📝</div>
                  <div className="text-sm text-slate-500">
                    No entries yet. Add your first waste entry to get started.
                  </div>
                </div>
              ) : null}
              {lastEntries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-white">
                      {e.categoryName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {e.entryDateStr}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {formatCurrency(e.amount)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
            <div className="text-sm font-medium text-slate-100">
              Last 7 days
            </div>
            <div className="mt-3 h-64">
              <Bar
                data={{
                  labels: chartLabels,
                  datasets: [
                    {
                      label: 'Waste',
                      data: chartValues,
                      backgroundColor: PRIMARY,
                      borderRadius: 10,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => ` ${formatCurrency(ctx.raw)}`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      ticks: { color: '#94a3b8' },
                      grid: { display: false },
                    },
                    y: {
                      ticks: {
                        color: '#94a3b8',
                        callback: (v) => String(v),
                      },
                      grid: { color: '#1e293b' },
                    },
                  },
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-20 right-4 z-50 rounded-full p-0 shadow-lg"
        style={{
          backgroundColor: PRIMARY,
          width: 56,
          height: 56,
        }}
        aria-label="Add entry"
      >
        <span className="text-3xl font-semibold leading-none text-white">+</span>
      </button>

      <AddEntrySheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={handleAfterSaved}
        supabase={supabase}
      />

      {toast ? (
        <Toast
          message={toast.message}
          onClose={() => setToast(null)}
        />
      ) : null}
    </section>
  )
}

