import { useEffect, useMemo, useState } from 'react'

const PRIMARY = '#0D9488'
const ONBOARDING_SELECTED_CATEGORIES_KEY = 'habitmirror_selected_categories'

function formatTimeHHMM(d) {
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

function formatDateYYYYMMDD(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function addMonths(date, months) {
  const d = new Date(date)
  const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  // Handle month overflow (e.g., Jan 31 -> Feb 28/29)
  if (d.getDate() < day) d.setDate(0)
  return d
}

function computeNextOccurrenceDate({ baseDate, recurrence }) {
  const d = new Date(baseDate)
  if (recurrence === 'daily') return addDays(d, 1)
  if (recurrence === 'weekly') return addDays(d, 7)
  return addMonths(d, 1) // monthly
}

function rupee(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '₹0.00'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n)
}

function normalizeAmountInput(raw) {
  // Allow numbers only with optional 2 decimals.
  // - "123"
  // - "123."
  // - "123.4"
  // - "123.45"
  // Reject more than 2 decimals.
  const v = raw.replace(/[^\d.]/g, '')
  const parts = v.split('.')
  if (parts.length === 1) return v
  if (parts.length > 2) return `${parts[0]}.${parts.slice(1).join('')}`
  const decimals = parts[1]
  if (decimals.length <= 2) return v
  return `${parts[0]}.${decimals.slice(0, 2)}`
}

export default function AddEntrySheet({
  open,
  onClose,
  onSaved,
  supabase,
  entry, // optional entry to edit
}) {
  const today = useMemo(() => new Date(), [])
  const now = useMemo(() => new Date(), [])

  const [activeCategories, setActiveCategories] = useState([])

  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(formatDateYYYYMMDD(today))
  const [entryTime, setEntryTime] = useState(formatTimeHHMM(today ?? now))
  const [description, setDescription] = useState('')

  const [recurringEnabled, setRecurringEnabled] = useState(false)
  const [recurrence, setRecurrence] = useState('daily') // daily | weekly | monthly

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return

    const categoriesJson = localStorage.getItem(ONBOARDING_SELECTED_CATEGORIES_KEY)
    const parsed = categoriesJson ? JSON.parse(categoriesJson) : []

    const mapped = Array.isArray(parsed)
      ? parsed.map((c) => ({
          id: String(c.id),
          name: String(c.name || c.id),
        }))
      : []

    setActiveCategories(mapped)

    if (entry) {
      // Editing mode
      setCategoryId(String(entry.category_id || ''))
      setAmount(String(entry.amount || ''))
      setDescription(entry.description || '')
      setRecurringEnabled(!!entry.is_recurring)
      setRecurrence(entry.recurrence_interval || 'daily')
      setEntryDate(entry.entry_date || formatDateYYYYMMDD(new Date()))
      setEntryTime(entry.entry_time || formatTimeHHMM(new Date()))
    } else {
      // Set defaults when opening.
      setCategoryId(mapped[0]?.id ?? '')
      setAmount('')
      setDescription('')
      setRecurringEnabled(false)
      setRecurrence('daily')
      setEntryDate(formatDateYYYYMMDD(new Date()))
      setEntryTime(formatTimeHHMM(new Date()))
    }
    setError('')
  }, [open, entry])

  async function ensureCustomCategory({ id, name }) {
    if (!id || !id.startsWith('custom-')) return id
    if (!supabase) return null

    // Create the category if needed (minimal fields).
    const { data, error } = await supabase
      .from('categories')
      .insert({ name })
      .select('id')
      .single()

    if (error) throw error
    return String(data.id)
  }

  async function handleSave() {
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const raw = amount.trim()
      if (!raw) throw new Error('Please enter an amount.')
      const amountNum = Number(raw)
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        throw new Error('Amount must be a positive number.')
      }

      // Ensure 2-decimal formatting.
      const amount2 = Math.round(amountNum * 100) / 100

      const { data: userData, error: userErr } = await supabase.auth.getUser()
      if (userErr) throw userErr
      const user = userData?.user
      if (!user) throw new Error('You are not logged in.')

      if (!categoryId) throw new Error('Please select a category.')

      // If custom category is selected, create it in DB.
      const finalCategoryId = await ensureCustomCategory({
        id: categoryId,
        name: activeCategories.find((c) => c.id === categoryId)?.name,
      })

      const payload = {
        user_id: user.id,
        category_id: finalCategoryId,
        amount: amount2,
        entry_date: entryDate, // expects YYYY-MM-DD
        entry_time: entryTime, // expects HH:MM
        description: description || null,
        is_recurring: recurringEnabled,
        recurrence_interval: recurringEnabled ? recurrence : null,
        next_occurrence_date: null,
      }

      let result
      if (entry) {
        // Update
        const { error: updateErr } = await supabase
          .from('waste_entries')
          .update(payload)
          .eq('id', entry.id)

        if (updateErr) throw updateErr
        result = { ok: true, updated: true }
      } else {
        // Insert and get id so we can optionally update next_occurrence_date.
        const { data: inserted, error: insertErr } = await supabase
          .from('waste_entries')
          .insert(payload)
          .select('id')
          .single()

        if (insertErr) throw insertErr

        if (recurringEnabled) {
          // Prompt required by spec.
          const shouldRepeat = window.confirm('Repeat this automatically?')
          if (shouldRepeat) {
            const base = new Date(`${entryDate}T${entryTime}`)
            const next = computeNextOccurrenceDate({
              baseDate: base,
              recurrence,
            })
            const nextStr = formatDateYYYYMMDD(next)

            const { error: updateErr } = await supabase
              .from('waste_entries')
              .update({ next_occurrence_date: nextStr })
              .eq('id', inserted.id)

            if (updateErr) throw updateErr
          }
        }
        result = { ok: true, inserted: true }
      }

      onClose()
      onSaved?.(result)
    } catch (err) {
      setError(err.message || 'Failed to save entry')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        role="presentation"
      />

      <div className="fixed inset-x-0 bottom-0 z-50">
        <div className="rounded-t-2xl border border-slate-800 bg-slate-950 p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-lg font-semibold text-white">Add Entry</div>
              <div className="mt-1 text-sm text-slate-400">
                Track your waste and keep momentum.
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-800 bg-slate-900/30 px-2 py-1 text-sm text-slate-200 hover:bg-slate-900/40"
            >
              ✕
            </button>
          </div>

          {error ? (
            <div className="mt-4 rounded-xl border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          <div className="mt-4 space-y-4">
            <label className="block">
              <div className="mb-1 text-sm font-medium text-slate-200">
                Category <span className="text-red-400">*</span>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={`w-full rounded-md border ${
                  !categoryId && error?.includes('category')
                    ? 'border-red-500'
                    : 'border-slate-800'
                } bg-slate-900/40 px-3 py-2 text-slate-100 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30`}
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="mb-1 text-sm font-medium text-slate-200">
                Amount (INR) <span className="text-red-400">*</span>
              </div>
              <input
                type="text"
                inputMode="decimal"
                pattern="^[0-9]*([.][0-9]{0,2})?$"
                value={amount}
                onChange={(e) => setAmount(normalizeAmountInput(e.target.value))}
                placeholder="e.g. 125.50"
                className={`w-full rounded-md border ${
                  !amount && error?.includes('amount')
                    ? 'border-red-500'
                    : 'border-slate-800'
                } bg-slate-900/40 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30`}
              />
              {!amount && error?.includes('amount') && (
                <div className="mt-1 text-xs text-red-400">Amount is required</div>
              )}
              <div className="mt-1 text-xs text-slate-500">
                {amount ? `Preview: ${rupee(amount)}` : 'Enter a number with up to 2 decimals.'}
              </div>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <div className="mb-1 text-sm font-medium text-slate-200">Date</div>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full rounded-md border border-slate-800 bg-slate-900/40 px-3 py-2 text-slate-100 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
                />
              </label>
              <label className="block">
                <div className="mb-1 text-sm font-medium text-slate-200">Time</div>
                <input
                  type="time"
                  value={entryTime}
                  onChange={(e) => setEntryTime(e.target.value)}
                  className="w-full rounded-md border border-slate-800 bg-slate-900/40 px-3 py-2 text-slate-100 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
                />
              </label>
            </div>

            <label className="block">
              <div className="mb-1 text-sm font-medium text-slate-200">
                Description (optional)
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a note about this entry..."
                rows={3}
                className="w-full resize-none rounded-md border border-slate-800 bg-slate-900/40 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
              />
            </label>

            <div className="rounded-xl border border-slate-800 bg-slate-900/20 p-3">
              <label className="flex items-center justify-between gap-3">
                <div className="text-sm font-medium text-slate-200">
                  Recurring
                </div>
                <input
                  type="checkbox"
                  checked={recurringEnabled}
                  onChange={(e) => setRecurringEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#0D9488]"
                />
              </label>

              {recurringEnabled ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[
                    { id: 'daily', label: 'Daily' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' },
                  ].map((r) => (
                    <label
                      key={r.id}
                      className={[
                        'flex cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition',
                        recurrence === r.id
                          ? 'border-[#0D9488]/60 bg-[#0D9488]/10 text-[#0D9488]'
                          : 'border-slate-800 bg-slate-950/20 text-slate-200 hover:bg-slate-900/40',
                      ].join(' ')}
                      style={
                        recurrence === r.id
                          ? { borderColor: `${PRIMARY}66` }
                          : undefined
                      }
                    >
                      <input
                        type="radio"
                        name="recurrence"
                        value={r.id}
                        checked={recurrence === r.id}
                        onChange={() => setRecurrence(r.id)}
                        className="h-4 w-4 accent-[#0D9488]"
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="w-full rounded-md border border-slate-800 bg-slate-900/20 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900/40 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="w-full rounded-md bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
              style={{ backgroundColor: PRIMARY }}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

