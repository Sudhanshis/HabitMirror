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

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addMonths(d, months) {
  const date = new Date(d)
  date.setMonth(date.getMonth() + months)
  return date
}

function getTimeOfDay(hour) {
  if (hour >= 6 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 22) return 'evening'
  return 'night'
}

function getDayOfWeek(dateStr) {
  const date = new Date(dateStr)
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return days[date.getDay()]
}

export default function Insights() {
  const { formatCurrency } = useCurrency()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [insights, setInsights] = useState([])

  const now = useMemo(() => new Date(), [])

  async function fetchInsights() {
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

      const currentMonthStart = startOfMonth(now)
      const currentMonthEnd = addMonths(currentMonthStart, 1)
      currentMonthEnd.setDate(currentMonthEnd.getDate() - 1)

      const lastMonthStart = addMonths(currentMonthStart, -1)
      const lastMonthEnd = addMonths(lastMonthStart, 1)
      lastMonthEnd.setDate(lastMonthEnd.getDate() - 1)

      const currentMonthStartStr = toYYYYMMDD(currentMonthStart)
      const currentMonthEndStr = toYYYYMMDD(currentMonthEnd)
      const lastMonthStartStr = toYYYYMMDD(lastMonthStart)
      const lastMonthEndStr = toYYYYMMDD(lastMonthEnd)

      // Fetch current month entries
      const { data: currentEntries, error: currErr } = await supabase
        .from('waste_entries')
        .select('amount, entry_date, entry_time, category_id')
        .eq('user_id', user.id)
        .gte('entry_date', currentMonthStartStr)
        .lte('entry_date', currentMonthEndStr)

      if (currErr) throw currErr

      // Fetch last month entries
      const { data: lastEntries, error: lastErr } = await supabase
        .from('waste_entries')
        .select('amount')
        .eq('user_id', user.id)
        .gte('entry_date', lastMonthStartStr)
        .lte('entry_date', lastMonthEndStr)

      if (lastErr) throw lastErr

      const current = currentEntries || []
      const last = lastEntries || []

      const currentTotal = current.reduce((sum, e) => sum + Number(e.amount || 0), 0)
      const lastTotal = last.reduce((sum, e) => sum + Number(e.amount || 0), 0)

      const insightsList = []

      // 1. Biggest waste category this month
      if (current.length > 0) {
        const categoryMap = new Map()
        for (const e of current) {
          const catId = e.category_id
          categoryMap.set(catId, (categoryMap.get(catId) || 0) + Number(e.amount || 0))
        }
        const topCategory = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1])[0]
        if (topCategory) {
          const catIds = [topCategory[0]]
          const { data: cats } = await supabase
            .from('categories')
            .select('name')
            .in('id', catIds)
          const catName = cats?.[0]?.name || 'Unknown'
          insightsList.push({
            icon: '📊',
            text: `Your biggest waste category this month is ${catName} at ${formatCurrency(topCategory[1])}`
          })
        }
      }

      // 2. Waste most on [day of week]
      if (current.length > 0) {
        const dayMap = new Map()
        for (const e of current) {
          const day = getDayOfWeek(e.entry_date)
          dayMap.set(day, (dayMap.get(day) || 0) + Number(e.amount || 0))
        }
        const topDay = Array.from(dayMap.entries()).sort((a, b) => b[1] - a[1])[0]
        if (topDay) {
          insightsList.push({
            icon: '📅',
            text: `You waste most on ${topDay[0]}`
          })
        }
      }

      // 3. Waste most in the [time of day]
      if (current.length > 0) {
        const timeMap = new Map()
        for (const e of current) {
          if (e.entry_time) {
            const hour = parseInt(e.entry_time.split(':')[0], 10)
            const period = getTimeOfDay(hour)
            timeMap.set(period, (timeMap.get(period) || 0) + Number(e.amount || 0))
          }
        }
        const topTime = Array.from(timeMap.entries()).sort((a, b) => b[1] - a[1])[0]
        if (topTime) {
          insightsList.push({
            icon: '🕐',
            text: `You waste most in the ${topTime[0]}`
          })
        }
      }

      // 4. Waste is [up/down] X% compared to last month
      if (lastTotal > 0) {
        const percent = ((currentTotal - lastTotal) / lastTotal * 100)
        const direction = percent >= 0 ? 'up' : 'down'
        insightsList.push({
          icon: '📈',
          text: `Your waste is ${direction} ${Math.abs(percent).toFixed(1)}% compared to last month`
        })
      }

      // 5. At this rate you will waste $[projected annual amount] this year
      if (currentTotal > 0) {
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
        const daysPassed = now.getDate()
        const dailyRate = currentTotal / daysPassed
        const projectedAnnual = dailyRate * 365
        insightsList.push({
          icon: '🔮',
          text: `At this rate you will waste ${formatCurrency(projectedAnnual)} this year`
        })
      }

      // 6. You are [X]% of the way to your monthly goal
      const month = now.getMonth() + 1
      const year = now.getFullYear()
      const { data: goals, error: goalErr } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('period', month)
        .eq('period_year', year)
        .limit(1)

      if (!goalErr && goals?.[0]) {
        const goal = goals[0]
        const target = Number(goal.target_amount || goal.target_value || goal.amount || 0)
        if (target > 0) {
          const percent = Math.min(100, (currentTotal / target) * 100)
          insightsList.push({
            icon: '🎯',
            text: `You are ${percent.toFixed(1)}% of the way to your monthly goal`
          })
        }
      }

      setInsights(insightsList)

    } catch (err) {
      setError(err.message || 'Failed to load insights')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInsights()
  }, [now])

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="text-sm text-slate-400">Loading insights...</div>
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
        Insights
      </h2>

      {insights.length === 0 ? (
        <div className="text-center py-8">
          <div className="text-4xl mb-2">💡</div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No insights yet. Add entries over time to see patterns emerge.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {insights.map((insight, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{insight.icon}</span>
                <p className="text-sm text-slate-900 dark:text-white">
                  {insight.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

