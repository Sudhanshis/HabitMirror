import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCurrency } from '../hooks/CurrencyContext'
import { SkeletonChartCard } from '../components/SkeletonLoaders'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Line, Pie, Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend
)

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

function startOfYear(d) {
  return new Date(d.getFullYear(), 0, 1)
}

function addDays(d, days) {
  const date = new Date(d)
  date.setDate(date.getDate() + days)
  return date
}

function addWeeks(d, weeks) {
  return addDays(d, weeks * 7)
}

function addMonths(d, months) {
  const date = new Date(d)
  date.setMonth(date.getMonth() + months)
  return date
}

function addYears(d, years) {
  const date = new Date(d)
  date.setFullYear(date.getFullYear() + years)
  return date
}

function getTimeOfDay(hour) {
  if (hour >= 6 && hour < 12) return 'Morning'
  if (hour >= 12 && hour < 18) return 'Afternoon'
  if (hour >= 18 && hour < 22) return 'Evening'
  return 'Night'
}

function getWeekNumber(d) {
  const firstDayOfYear = new Date(d.getFullYear(), 0, 1)
  const pastDaysOfYear = (d - firstDayOfYear) / 86400000
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7)
}

export default function Analytics() {
  const { formatCurrency } = useCurrency()
  const [selectedTab, setSelectedTab] = useState('week')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [total, setTotal] = useState(0)
  const [trend, setTrend] = useState(null) // { direction: 'up'|'down', percent: number }

  const [lineLabels, setLineLabels] = useState([])
  const [lineValues, setLineValues] = useState([])

  const [pieData, setPieData] = useState([])

  const [barLabels, setBarLabels] = useState([])
  const [barValues, setBarValues] = useState([])

  const [top5, setTop5] = useState([])

  const now = useMemo(() => new Date(), [])

  const periodConfig = useMemo(() => {
    const today = new Date(now)
    today.setHours(0, 0, 0, 0)

    if (selectedTab === 'week') {
      const start = addDays(today, -6)
      const end = today
      const prevStart = addDays(start, -7)
      const prevEnd = addDays(end, -7)
      return { start, end, prevStart, prevEnd, type: 'daily' }
    } else if (selectedTab === 'month') {
      const start = startOfMonth(today)
      const end = today
      const prevStart = addMonths(start, -1)
      const prevEnd = addDays(start, -1)
      return { start, end, prevStart, prevEnd, type: 'weekly' }
    } else { // year
      const start = startOfYear(today)
      const end = today
      const prevStart = addYears(start, -1)
      const prevEnd = addDays(start, -1)
      return { start, end, prevStart, prevEnd, type: 'monthly' }
    }
  }, [selectedTab, now])

  async function fetchAnalytics() {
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

      const { start, end, prevStart, prevEnd, type } = periodConfig

      const startStr = toYYYYMMDD(start)
      const endStr = toYYYYMMDD(end)
      const prevStartStr = toYYYYMMDD(prevStart)
      const prevEndStr = toYYYYMMDD(prevEnd)

      // Fetch entries for current and previous period
      const { data: currentRaw, error: currErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, entry_time, category_id')
        .eq('user_id', user.id)
        .gte('entry_date', startStr)
        .lte('entry_date', endStr)

      if (currErr) throw currErr

      const { data: prevRaw, error: prevErr } = await supabase
        .from('waste_entries')
        .select('amount')
        .eq('user_id', user.id)
        .gte('entry_date', prevStartStr)
        .lte('entry_date', prevEndStr)

      if (prevErr) throw prevErr

      const currentEntries = currentRaw || []
      const prevEntries = prevRaw || []

      // Total and trend
      const currentTotal = currentEntries.reduce((sum, e) => sum + Number(e.amount || 0), 0)
      const prevTotal = prevEntries.reduce((sum, e) => sum + Number(e.amount || 0), 0)

      setTotal(currentTotal)

      if (prevTotal > 0) {
        const percent = ((currentTotal - prevTotal) / prevTotal) * 100
        setTrend({
          direction: percent >= 0 ? 'up' : 'down',
          percent: Math.abs(percent)
        })
      } else {
        setTrend(null)
      }

      // Line chart data
      if (type === 'daily') {
        // Daily for week
        const dayMap = new Map()
        for (let i = 0; i < 7; i++) {
          const d = addDays(start, i)
          dayMap.set(toYYYYMMDD(d), 0)
        }
        for (const e of currentEntries) {
          const key = e.entry_date
          if (dayMap.has(key)) {
            dayMap.set(key, dayMap.get(key) + Number(e.amount || 0))
          }
        }
        const labels = Array.from(dayMap.keys()).map(d => {
          const date = new Date(d)
          return date.toLocaleDateString('en-IN', { weekday: 'short' })
        })
        const values = Array.from(dayMap.values())
        setLineLabels(labels)
        setLineValues(values)
      } else if (type === 'weekly') {
        // Weekly for month
        const weekMap = new Map()
        const startWeek = getWeekNumber(start)
        const endWeek = getWeekNumber(end)
        for (let w = startWeek; w <= endWeek; w++) {
          weekMap.set(w, 0)
        }
        for (const e of currentEntries) {
          const date = new Date(e.entry_date)
          const week = getWeekNumber(date)
          if (weekMap.has(week)) {
            weekMap.set(week, weekMap.get(week) + Number(e.amount || 0))
          }
        }
        const labels = Array.from(weekMap.keys()).map(w => `Week ${w}`)
        const values = Array.from(weekMap.values())
        setLineLabels(labels)
        setLineValues(values)
      } else { // monthly
        // Monthly for year
        const monthMap = new Map()
        for (let m = 0; m < 12; m++) {
          monthMap.set(m, 0)
        }
        for (const e of currentEntries) {
          const date = new Date(e.entry_date)
          const month = date.getMonth()
          monthMap.set(month, monthMap.get(month) + Number(e.amount || 0))
        }
        const labels = Array.from(monthMap.keys()).map(m => {
          const date = new Date(now.getFullYear(), m, 1)
          return date.toLocaleDateString('en-IN', { month: 'short' })
        })
        const values = Array.from(monthMap.values())
        setLineLabels(labels)
        setLineValues(values)
      }

      // Pie chart: category breakdown
      const categoryMap = new Map()
      for (const e of currentEntries) {
        const catId = e.category_id
        categoryMap.set(catId, (categoryMap.get(catId) || 0) + Number(e.amount || 0))
      }

      if (categoryMap.size > 0) {
        const catIds = Array.from(categoryMap.keys())
        const { data: cats, error: catErr } = await supabase
          .from('categories')
          .select('id, name, color')
          .in('id', catIds)

        if (catErr) throw catErr

        const catById = (cats || []).reduce((acc, c) => {
          acc[c.id] = c
          return acc
        }, {})

        const pie = Array.from(categoryMap.entries()).map(([id, amount]) => ({
          name: catById[id]?.name || 'Unknown',
          amount,
          color: catById[id]?.color || '#666'
        })).sort((a, b) => b.amount - a.amount)

        setPieData(pie)

        // Top 5 categories
        const top5Arr = pie.slice(0, 5).map(cat => ({
          ...cat,
          percentage: currentTotal > 0 ? (cat.amount / currentTotal * 100).toFixed(1) : 0
        }))
        setTop5(top5Arr)
      } else {
        setPieData([])
        setTop5([])
      }

      // Bar chart: time of day
      const timeMap = new Map([['Morning', 0], ['Afternoon', 0], ['Evening', 0], ['Night', 0]])
      for (const e of currentEntries) {
        const time = e.entry_time
        if (time) {
          const hour = parseInt(time.split(':')[0], 10)
          const period = getTimeOfDay(hour)
          timeMap.set(period, timeMap.get(period) + Number(e.amount || 0))
        }
      }
      const barLabelsArr = ['Morning', 'Afternoon', 'Evening', 'Night']
      const barValuesArr = barLabelsArr.map(l => timeMap.get(l))
      setBarLabels(barLabelsArr)
      setBarValues(barValuesArr)

    } catch (err) {
      setError(err.message || 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics()
  }, [selectedTab, periodConfig])

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="mb-4 h-8 w-64 rounded bg-slate-700 animate-pulse"></div>
        <div className="flex gap-2 mb-5">
          <div className="h-8 w-20 rounded bg-slate-700 animate-pulse"></div>
          <div className="h-8 w-20 rounded bg-slate-700 animate-pulse"></div>
          <div className="h-8 w-20 rounded bg-slate-700 animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 mb-4">
          <SkeletonChartCard />
          <SkeletonChartCard />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkeletonChartCard />
          <SkeletonChartCard />
        </div>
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

      {/* Tab selector */}
      <div className="mb-6 flex space-x-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        {['week', 'month', 'year'].map(tab => (
          <button
            key={tab}
            onClick={() => setSelectedTab(tab)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium capitalize transition ${
              selectedTab === tab
                ? 'bg-white text-slate-900 shadow dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Total with trend */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="text-sm text-slate-600 dark:text-slate-400">Total Waste</div>
        <div className="mt-1 flex items-center gap-2">
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(total)}
          </div>
          {trend && (
            <div className={`flex items-center gap-1 text-sm ${
              trend.direction === 'up' ? 'text-red-500' : 'text-green-500'
            }`}>
              <span>{trend.direction === 'up' ? '↑' : '↓'}</span>
              <span>{trend.percent.toFixed(1)}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Line chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Waste Over Time
          </h3>
          <div className="h-64">
            <Line
              data={{
                labels: lineLabels,
                datasets: [{
                  label: 'Waste',
                  data: lineValues,
                  borderColor: PRIMARY,
                  backgroundColor: PRIMARY,
                  tension: 0.1,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#1e293b' },
                  },
                  x: {
                    ticks: { color: '#94a3b8' },
                    grid: { display: false },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Pie chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Category Breakdown
          </h3>
          <div className="h-64">
            {pieData.length > 0 ? (
              <Pie
                data={{
                  labels: pieData.map(d => d.name),
                  datasets: [{
                    data: pieData.map(d => d.amount),
                    backgroundColor: pieData.map(d => d.color),
                  }],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => {
                          const total = ctx.dataset.data.reduce((a, b) => a + b, 0)
                          const percent = ((ctx.parsed / total) * 100).toFixed(1)
                          return `${ctx.label}: ${formatCurrency(ctx.parsed)} (${percent}%)`
                        },
                      },
                    },
                  },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-500">
                No data
              </div>
            )}
          </div>
        </div>

        {/* Bar chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Time of Day Breakdown
          </h3>
          <div className="h-64">
            <Bar
              data={{
                labels: barLabels,
                datasets: [{
                  label: 'Waste',
                  data: barValues,
                  backgroundColor: PRIMARY,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#1e293b' },
                  },
                  x: {
                    ticks: { color: '#94a3b8' },
                    grid: { display: false },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Top 5 categories */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Top 5 Categories
          </h3>
          <div className="space-y-3">
            {top5.length > 0 ? (
              top5.map((cat, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {cat.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(cat.amount)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {cat.percentage}%
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <div className="text-3xl mb-2">📊</div>
                <div className="text-sm text-slate-500">
                  No data available. Add entries to see analytics.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

