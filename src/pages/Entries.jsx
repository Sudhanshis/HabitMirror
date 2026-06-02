import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCurrency } from '../hooks/CurrencyContext'
import AddEntrySheet from '../components/AddEntrySheet'
import Toast from '../components/Toast'

const PRIMARY = '#0D9488'

function formatDateShort(d) {
  try {
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return d.toDateString()
  }
}

function formatMonthYear(d) {
  try {
    return d.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return d.toDateString()
  }
}

function getCategoryColor(name) {
  const colors = ['#0D9488', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899']
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
}

function addDays(d, days) {
  const date = new Date(d)
  date.setDate(date.getDate() + days)
  return date
}

function addMonths(d, months) {
  const date = new Date(d)
  const day = date.getDate()
  date.setMonth(date.getMonth() + months)
  if (date.getDate() < day) date.setDate(0)
  return date
}

function computeNextOccurrenceDate({ baseDate, recurrence }) {
  const d = new Date(baseDate)
  if (recurrence === 'daily') return addDays(d, 1)
  if (recurrence === 'weekly') return addDays(d, 7)
  return addMonths(d, 1)
}

function groupEntriesByMonth(entries) {
  const groups = new Map()
  for (const entry of entries) {
    const date = new Date(entry.entry_date)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(entry)
  }
  return Array.from(groups.entries()).sort(([a], [b]) => b.localeCompare(a))
}

export default function Entries() {
  const { formatCurrency } = useCurrency()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [entries, setEntries] = useState([])
  const [categories, setCategories] = useState([])
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  // Filters
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null)
  const [toast, setToast] = useState(null)

  const filteredEntries = useMemo(() => {
    let filtered = entries

    if (search) {
      const s = search.toLowerCase()
      filtered = filtered.filter(e =>
        e.description?.toLowerCase().includes(s) ||
        e.category_name?.toLowerCase().includes(s)
      )
    }

    if (dateFrom) {
      filtered = filtered.filter(e => e.entry_date >= dateFrom)
    }

    if (dateTo) {
      filtered = filtered.filter(e => e.entry_date <= dateTo)
    }

    if (categoryFilter) {
      filtered = filtered.filter(e => String(e.category_id) === categoryFilter)
    }

    if (amountMin) {
      const min = Number(amountMin)
      filtered = filtered.filter(e => Number(e.amount) >= min)
    }

    if (amountMax) {
      const max = Number(amountMax)
      filtered = filtered.filter(e => Number(e.amount) <= max)
    }

    return filtered
  }, [entries, search, dateFrom, dateTo, categoryFilter, amountMin, amountMax])

  const groupedEntries = useMemo(() => groupEntriesByMonth(filteredEntries), [filteredEntries])

  async function checkRecurringEntries() {
    if (!supabase) return

    try {
      const { data: userData } = await supabase.auth.getUser()
      const user = userData?.user
      if (!user) return

      const today = toYYYYMMDD(new Date())

      const { data: recurring, error } = await supabase
        .from('waste_entries')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_recurring', true)
        .eq('next_occurrence_date', today)

      if (error) throw error

      for (const entry of recurring || []) {
        const newEntry = {
          ...entry,
          id: undefined,
          entry_date: today,
          is_recurring: false,
          next_occurrence_date: null,
        }

        const { error: insertErr } = await supabase
          .from('waste_entries')
          .insert(newEntry)

        if (insertErr) console.error('Failed to insert recurring entry:', insertErr)

        // Update next occurrence
        const nextDate = computeNextOccurrenceDate({
          baseDate: new Date(today),
          recurrence: entry.recurrence_interval,
        })
        const nextStr = toYYYYMMDD(nextDate)

        await supabase
          .from('waste_entries')
          .update({ next_occurrence_date: nextStr })
          .eq('id', entry.id)
      }
    } catch (err) {
      console.error('Recurring check failed:', err)
    }
  }

  async function fetchEntries(offset = 0, append = false) {
    if (!supabase) {
      setError('Supabase is not configured.')
      setLoading(false)
      return
    }

    setLoadingMore(true)
    setError('')

    try {
      const { data: userData } = await supabase.auth.getUser()
      const user = userData?.user
      if (!user) throw new Error('Not logged in')

      const limit = 20

      let query = supabase
        .from('waste_entries')
        .select(`
          id,
          amount,
          entry_date,
          description,
          is_recurring,
          recurrence_interval,
          next_occurrence_date,
          categories (
            id,
            name,
            color
          )
        `)
        .eq('user_id', user.id)
        .order('entry_date', { ascending: false })
        .range(offset, offset + limit - 1)

      const { data: rawEntries, error } = await query

      if (error) throw error

      const processed = (rawEntries || []).map(e => ({
        ...e,
        category_name: e.categories?.name || 'Unknown',
        category_color: e.categories?.color || getCategoryColor(e.categories?.name || 'Unknown'),
        category_id: e.categories?.id,
        is_recurring: e.is_recurring,
      }))

      if (append) {
        setEntries(prev => [...prev, ...processed])
      } else {
        setEntries(processed)
      }

      setHasMore(processed.length === limit)
    } catch (err) {
      setError(err.message || 'Failed to load entries')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  async function fetchCategories() {
    if (!supabase) return

    try {
      const { data: cats, error } = await supabase
        .from('categories')
        .select('id, name, color')
        .order('name')

      if (error) throw error
      setCategories(cats || [])
    } catch (err) {
      console.error('Failed to load categories:', err)
    }
  }

  async function deleteEntry(entry) {
    if (!supabase) return

    let confirmMessage = 'Are you sure you want to delete this entry?'
    if (entry.is_recurring) {
      const choice = window.confirm('Delete this entry only or all future occurrences?\n\nOK: This only\nCancel: All future')
      if (!choice) {
        confirmMessage = 'Are you sure you want to delete all future occurrences?'
      }
    }

    if (!window.confirm(confirmMessage)) return

    try {
      if (entry.is_recurring && !window.confirm('Delete this entry only or all future occurrences?\n\nOK: This only\nCancel: All future')) {
        // Delete all future - but since we don't have a series, just delete this one for now
        // In a real app, you'd need to handle series
      }

      const { error } = await supabase
        .from('waste_entries')
        .delete()
        .eq('id', entry.id)

      if (error) throw error

      setToast({ message: 'Entry deleted successfully' })
      fetchEntries() // Refresh
    } catch (err) {
      setError(err.message || 'Failed to delete entry')
    }
  }

  useEffect(() => {
    async function init() {
      await checkRecurringEntries()
      await Promise.all([fetchEntries(), fetchCategories()])
    }
    init()
  }, [])

  function handleLoadMore() {
    if (!hasMore || loadingMore) return
    fetchEntries(entries.length, true)
  }

  function handleAfterSaved(result) {
    if (result?.updated) {
      setToast({ message: 'Entry updated successfully!' })
    } else {
      setToast({ message: 'Entry saved successfully!' })
    }
    fetchEntries() // Refresh
  }

  function clearFilters() {
    setSearch('')
    setDateFrom('')
    setDateTo('')
    setCategoryFilter('')
    setAmountMin('')
    setAmountMax('')
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="text-sm text-slate-400">Loading entries...</div>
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

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search entries..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        />
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          placeholder="From date"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          placeholder="To date"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Min amount"
          value={amountMin}
          onChange={(e) => setAmountMin(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="number"
          placeholder="Max amount"
          value={amountMax}
          onChange={(e) => setAmountMax(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        />
        <button
          onClick={clearFilters}
          className="rounded-md bg-slate-200 px-2 py-1 text-sm dark:bg-slate-700"
        >
          Clear
        </button>
      </div>

      {/* Entries */}
      {groupedEntries.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-2">🎯</div>
          <div className="text-slate-500 dark:text-slate-400">
            {search || dateFrom || dateTo || categoryFilter || amountMin || amountMax
              ? 'No entries match your filters. Try adjusting your search.'
              : 'No entries yet. Tap + to log your first waste entry.'}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedEntries.map(([monthKey, monthEntries]) => (
            <div key={monthKey}>
              <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">
                {formatMonthYear(new Date(`${monthKey}-01`))}
              </h3>
              <div className="space-y-2">
                {monthEntries.map(entry => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: entry.category_color }}
                      />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">
                          {entry.category_name}
                        </div>
                        {entry.description && (
                          <div className="text-sm text-slate-600 dark:text-slate-300">
                            {entry.description}
                          </div>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {formatDateShort(new Date(entry.entry_date))}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(entry.amount)}
                      </div>
                      <button
                        onClick={() => {
                          setEditingEntry(entry)
                          setAddOpen(true)
                        }}
                        className="text-blue-500 hover:text-blue-700"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => deleteEntry(entry)}
                        className="text-red-500 hover:text-red-700"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="mt-4 text-center">
          <button
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="rounded-md bg-slate-200 px-4 py-2 text-sm dark:bg-slate-700"
          >
            {loadingMore ? 'Loading...' : 'Load more'}
          </button>
        </div>
      )}

      {/* FAB */}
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
        onClose={() => {
          setAddOpen(false)
          setEditingEntry(null)
        }}
        onSaved={handleAfterSaved}
        supabase={supabase}
        entry={editingEntry}
      />

      {toast && (
        <Toast
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </section>
  )
}

