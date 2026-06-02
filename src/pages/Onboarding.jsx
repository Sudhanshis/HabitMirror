import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const PRIMARY = '#0D9488'
const ONBOARDING_KEY = 'habitmirror_onboarding_completed'
const SELECTED_CATEGORIES_KEY = 'habitmirror_selected_categories'
const DEFAULT_CATEGORIES_LIMIT = 12

function AppLogo() {
  // Simple inline logo (no extra image assets needed).
  return (
    <div className="flex items-center gap-3">
      <div
        className="grid h-11 w-11 place-items-center rounded-xl border border-[#0D9488]/40 bg-[#0D9488]/10"
        style={{ color: PRIMARY }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2C6.477 2 2 6.477 2 12c0 5.523 4.477 10 10 10 5.523 0 10-4.477 10-10C22 6.477 17.523 2 12 2Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M8 15.5c1.1-2.8 6.9-2.8 8 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M9 10h.01M15 10h.01"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div>
        <div className="text-lg font-semibold text-white">Habit Mirror</div>
        <div className="text-sm text-slate-400">Track what you waste. Change how you spend.</div>
      </div>
    </div>
  )
}

function StepIndicator({ step, total = 3 }) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-sm text-slate-300">
        <div>
          Step {step} of {total}
        </div>
        <div className="hidden sm:block text-slate-500">Complete all steps to unlock your dashboard.</div>
      </div>

      <div className="mt-3 flex gap-3">
        {Array.from({ length: total }).map((_, idx) => {
          const s = idx + 1
          const isActive = s === step
          const isDone = s < step

          return (
            <div key={s} className="flex-1">
              <div className="flex items-center gap-2">
                <div
                  className={[
                    'h-3 w-3 rounded-full border',
                    isDone || isActive
                      ? 'border-[#0D9488]/60 bg-[#0D9488]/30'
                      : 'border-slate-700 bg-slate-900',
                  ].join(' ')}
                  style={isActive ? { backgroundColor: PRIMARY, opacity: 0.25 } : undefined}
                />
                <div className="text-xs text-slate-500">{s}</div>
              </div>
              {s < total ? (
                <div
                  className="mx-auto mt-2 h-1 w-full rounded-full bg-slate-800"
                  style={isDone ? { backgroundColor: `${PRIMARY}55` } : undefined}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function getCategoryIcon(category) {
  if (category?.icon) return category.icon
  if (category?.emoji) return category.emoji

  const name = String(category?.name || '').toLowerCase()
  if (name.includes('food') || name.includes('drink')) return '🍽️'
  if (name.includes('transport') || name.includes('car') || name.includes('travel')) return '🚗'
  if (name.includes('energy') || name.includes('electric') || name.includes('power')) return '⚡'
  if (name.includes('water')) return '💧'
  if (name.includes('clothing') || name.includes('fashion')) return '👕'
  if (name.includes('waste') || name.includes('trash')) return '🗑️'
  if (name.includes('paper')) return '📄'
  if (name.includes('plastic')) return '🧴'
  return '🧩'
}

function ToggleCard({ selected, icon, name, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={[
        'rounded-xl border px-4 py-3 text-left transition',
        selected ? 'border-[#0D9488]/70 bg-[#0D9488]/10' : 'border-slate-800 bg-slate-950/30 hover:bg-slate-900/40',
      ].join(' ')}
    >
      <div className="flex items-center gap-3">
        <div
          className="grid h-10 w-10 place-items-center rounded-lg border border-slate-800"
          style={selected ? { borderColor: `${PRIMARY}66`, color: PRIMARY } : undefined}
        >
          <span className="text-xl">{icon}</span>
        </div>
        <div>
          <div className="text-sm font-medium text-slate-100">{name}</div>
          <div className="text-xs text-slate-500">
            {selected ? 'Selected' : 'Tap to select'}
          </div>
        </div>
      </div>
    </button>
  )
}

export default function Onboarding() {
  const navigate = useNavigate()

  const [step, setStep] = useState(1)

  // Step 2 state
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [categoriesError, setCategoriesError] = useState('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(() => new Set())
  const [customCategoryName, setCustomCategoryName] = useState('')
  const [customCategories, setCustomCategories] = useState(() => []) // [{id,name}]

  // Step 3 state
  const [targetMode, setTargetMode] = useState('amount') // 'amount' | 'percentage'
  const [targetValue, setTargetValue] = useState('')
  const [savingGoal, setSavingGoal] = useState(false)
  const [goalError, setGoalError] = useState('')
  const [goalSuccess, setGoalSuccess] = useState('')

  const allSelectableCategories = useMemo(() => {
    // Merge default + custom so custom cards can be toggled.
    return [
      ...categories,
      ...customCategories.map((c) => ({ ...c, isCustom: true })),
    ]
  }, [categories, customCategories])

  async function loadDefaultCategories() {
    if (!supabase) throw new Error('Supabase is not configured. Check .env variables.')
    setCategoriesLoading(true)
    setCategoriesError('')

    try {
      // We don’t know your exact schema, so we fetch * and filter client-side.
      // Expected: `categories` table with a boolean-ish default field:
      // `is_default` OR `isDefault` OR `default`.
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .limit(100)

      if (error) throw error
      const rows = Array.isArray(data) ? data : []

      const defaults = rows.filter((row) => {
        return row?.is_default === true || row?.isDefault === true || row?.default === true
      })

      const normalized = defaults.slice(0, DEFAULT_CATEGORIES_LIMIT).map((row, idx) => {
        const id =
          row?.id ?? row?.category_id ?? row?.uuid ?? row?.name ?? `default-${idx}`
        const name = row?.name ?? row?.title ?? String(id)
        return { id: String(id), name: String(name), icon: row?.icon ?? row?.emoji }
      })

      if (normalized.length === 0) {
        throw new Error(
          'No default categories found. Ensure your `categories` table has default flags (is_default/isDefault/default).'
        )
      }

      setCategories(normalized)
    } catch (err) {
      setCategoriesError(err.message || 'Failed to load categories')
    } finally {
      setCategoriesLoading(false)
    }
  }

  async function handleContinueToStep3() {
    // Save selections to localStorage so we can use them later in the dashboard.
    const ids = Array.from(selectedCategoryIds)
    const selectionPayload = ids.map((id) => {
      const cat = allSelectableCategories.find((c) => String(c.id) === String(id))
      return {
        id: String(id),
        name: cat?.name || id,
        isCustom: Boolean(cat?.isCustom),
      }
    })

    localStorage.setItem(SELECTED_CATEGORIES_KEY, JSON.stringify(selectionPayload))
    setStep(3)
  }

  function toggleCategory(id) {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      const key = String(id)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function addCustomCategory() {
    const name = customCategoryName.trim()
    if (!name) return
    const id = `custom-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`
    setCustomCategories((prev) => [...prev, { id, name }])
    setCustomCategoryName('')
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  async function handleStartTracking() {
    if (!supabase) {
      setGoalError('Supabase is not configured. Check .env variables.')
      return
    }

    setGoalError('')
    setGoalSuccess('')
    setSavingGoal(true)

    try {
      const raw = targetValue.trim()
      if (!raw) throw new Error('Please enter a monthly target.')
      const numericValue = Number(raw)
      if (Number.isNaN(numericValue) || numericValue <= 0) {
        throw new Error('Monthly target must be a valid positive number.')
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser()
      if (userErr) throw userErr
      const user = userData?.user
      if (!user) throw new Error('You are not logged in.')

      // Your requested requirement: save to the `goals` table.
      // Since your schema isn’t present in this repo, we use a common set of columns.
      // If your column names differ, update the insert payload below.
      const now = new Date()
      const month = now.getMonth() + 1
      const year = now.getFullYear()

      const payload = {
        user_id: user.id,
        // Keep compatibility with different possible column names.
        target_amount: numericValue,
        target_value: numericValue,
        target_type: targetMode, // 'amount' | 'percentage'
        // Some schemas may use camelCase.
        targetAmount: numericValue,
        period: month,
        period_year: year,
      }

      const { error: insertErr } = await supabase
        .from('goals')
        .insert(payload)

      if (insertErr) throw insertErr

      // Mark onboarding as completed and redirect.
      localStorage.setItem(ONBOARDING_KEY, 'true')
      localStorage.setItem(
        'habitmirror_monthly_target',
        JSON.stringify({
          targetMode,
          targetValue: numericValue,
          month,
          year,
        }),
      )

      setGoalSuccess('Started! Redirecting to your dashboard...')
      setTimeout(() => navigate('/dashboard', { replace: true }), 800)
    } catch (err) {
      setGoalError(err.message || 'Failed to save your goal')
    } finally {
      setSavingGoal(false)
    }
  }

  // Load categories when user reaches step 2.
  useEffect(() => {
    if (step !== 2) return
    loadDefaultCategories()
  }, [step])

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-xl border border-slate-800 bg-slate-900/30 p-6 shadow">
        <AppLogo />

        <StepIndicator step={step} total={3} />

        {step === 1 ? (
          <div className="mt-6">
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-5">
              <h2 className="text-xl font-semibold text-white">Welcome</h2>
              <p className="mt-2 text-sm text-slate-400">
                Let’s set up your Habit Mirror so we can track your waste reduction goals.
              </p>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-6 w-full rounded-md bg-[#0D9488] px-4 py-3 font-medium text-white transition hover:brightness-110"
                style={{ backgroundColor: PRIMARY }}
              >
                Get Started
              </button>
            </div>

            <div className="mt-4 text-xs text-slate-500">
              We’ll only show this onboarding once after your first registration.
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Categories</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Pick the categories you want to track. You can add custom categories too.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  // Focus custom input when user clicks.
                  const el = document.getElementById('custom-category-input')
                  el?.focus?.()
                }}
                className="rounded-md border border-[#0D9488]/50 bg-[#0D9488]/10 px-3 py-2 text-sm font-medium text-[#0D9488]"
                style={{ borderColor: `${PRIMARY}66`, color: PRIMARY }}
              >
                Add custom category
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-200">
                Custom category
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="custom-category-input"
                  className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
                  value={customCategoryName}
                  onChange={(e) => setCustomCategoryName(e.target.value)}
                  placeholder="e.g. Household supplies"
                />
                <button
                  type="button"
                  onClick={addCustomCategory}
                  disabled={!customCategoryName.trim()}
                  className="rounded-md bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                  style={{ backgroundColor: PRIMARY }}
                >
                  Add
                </button>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Custom categories are stored locally for this onboarding (unless you add a DB table later).
              </div>
            </div>

            {categoriesError ? (
              <div className="mt-4 rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                {categoriesError}
              </div>
            ) : null}

            {categoriesLoading ? (
              <div className="mt-6 text-sm text-slate-300">Loading categories...</div>
            ) : (
              <div className="mt-6">
                <div className="mb-3 text-sm text-slate-300">
                  Select {DEFAULT_CATEGORIES_LIMIT} default categories (plus any custom ones).
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {allSelectableCategories.map((cat) => {
                    const id = String(cat.id)
                    return (
                      <ToggleCard
                        key={id}
                        selected={selectedCategoryIds.has(id)}
                        icon={getCategoryIcon(cat)}
                        name={cat.name}
                        onToggle={() => toggleCategory(id)}
                      />
                    )
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-md border border-slate-800 bg-slate-950/30 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900/40"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleContinueToStep3}
                disabled={selectedCategoryIds.size === 0}
                className="ml-auto rounded-md bg-[#0D9488] px-5 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                style={{ backgroundColor: PRIMARY }}
              >
                Continue
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-6">
            <h2 className="text-xl font-semibold text-white">Goals</h2>
            <p className="mt-2 text-sm text-slate-400">
              Set your monthly waste reduction target.
            </p>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/40 p-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTargetMode('amount')}
                  className={[
                    'rounded-md px-4 py-2 text-sm font-medium transition',
                    targetMode === 'amount'
                      ? 'bg-[#0D9488] text-white'
                      : 'border border-slate-800 bg-slate-950/30 text-slate-200 hover:bg-slate-900/40',
                  ].join(' ')}
                  style={targetMode === 'amount' ? { backgroundColor: PRIMARY } : undefined}
                >
                  Rupees (INR)
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('percentage')}
                  className={[
                    'rounded-md px-4 py-2 text-sm font-medium transition',
                    targetMode === 'percentage'
                      ? 'bg-[#0D9488] text-white'
                      : 'border border-slate-800 bg-slate-950/30 text-slate-200 hover:bg-slate-900/40',
                  ].join(' ')}
                  style={targetMode === 'percentage' ? { backgroundColor: PRIMARY } : undefined}
                >
                  Percentage
                </button>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-200">
                  Monthly target ({targetMode === 'amount' ? '₹' : '%' })
                </label>
                <input
                  className="mt-2 w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/30"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder={targetMode === 'amount' ? 'e.g. 500' : 'e.g. 15'}
                  inputMode="decimal"
                />
                <div className="mt-2 text-xs text-slate-500">
                  Example: {targetMode === 'amount' ? '₹500' : '15%'} monthly waste reduction.
                </div>
              </div>

              {goalError ? (
                <div className="mt-4 rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                  {goalError}
                </div>
              ) : null}
              {goalSuccess ? (
                <div className="mt-4 rounded-md border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-200">
                  {goalSuccess}
                </div>
              ) : null}

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={savingGoal}
                  className="rounded-md border border-slate-800 bg-slate-950/30 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900/40 disabled:opacity-60"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleStartTracking}
                  disabled={savingGoal}
                  className="ml-auto rounded-md bg-[#0D9488] px-5 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                  style={{ backgroundColor: PRIMARY }}
                >
                  {savingGoal ? 'Starting...' : 'Start Tracking'}
                </button>
              </div>
            </div>

            <div className="mt-4 text-xs text-slate-500">
              If your `goals` table uses different column names, update the insert payload in this file.
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

