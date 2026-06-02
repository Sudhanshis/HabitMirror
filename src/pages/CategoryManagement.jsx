import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const ICONS = [
  '🍔', '🍕', '🍣', '🍜', '☕', '🍺', '🛒', '🚗', '🏠', '💡',
  '👕', '🎬', '🎵', '📚', '💻', '📱', '🏃', '🚲', '✈️', '🏖️'
]

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
]

export default function CategoryManagement() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState([])
  const [usageCounts, setUsageCounts] = useState(new Map())
  const [editing, setEditing] = useState(null)
  const [adding, setAdding] = useState(false)
  const [formData, setFormData] = useState({ name: '', icon: ICONS[0], color: COLORS[0] })

  useEffect(() => {
    fetchCategories()
  }, [])

  async function fetchCategories() {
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

      // Fetch all categories (defaults + user)
      const { data: cats, error: catErr } = await supabase
        .from('categories')
        .select('*')
        .order('name')

      if (catErr) throw catErr

      setCategories(cats || [])

      // Fetch usage counts
      const catIds = cats?.map(c => c.id) || []
      if (catIds.length > 0) {
        const { data: usages, error: usageErr } = await supabase
          .from('waste_entries')
          .select('category_id')
          .eq('user_id', user.id)
          .in('category_id', catIds)

        if (usageErr) throw usageErr

        const counts = new Map()
        usages?.forEach(u => {
          counts.set(u.category_id, (counts.get(u.category_id) || 0) + 1)
        })
        setUsageCounts(counts)
      }
    } catch (err) {
      setError(err.message || 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  async function saveCategory() {
    if (!supabase) return

    try {
      const { data: userData } = await supabase.auth.getUser()
      const user = userData?.user
      if (!user) throw new Error('Not logged in')

      if (editing) {
        // Update
        const { error } = await supabase
          .from('categories')
          .update({
            name: formData.name,
            icon: formData.icon,
            color: formData.color
          })
          .eq('id', editing.id)

        if (error) throw error
      } else {
        // Insert
        const { error } = await supabase
          .from('categories')
          .insert({
            name: formData.name,
            icon: formData.icon,
            color: formData.color,
            user_id: user.id
          })

        if (error) throw error
      }

      setEditing(null)
      setAdding(false)
      setFormData({ name: '', icon: ICONS[0], color: COLORS[0] })
      fetchCategories()
    } catch (err) {
      setError(err.message || 'Failed to save category')
    }
  }

  async function deleteCategory(cat) {
    if (!cat.user_id) {
      // Default category - deactivate
      if (window.confirm('This is a default category. Deactivate it instead?')) {
        try {
          const { error } = await supabase
            .from('categories')
            .update({ active: false })
            .eq('id', cat.id)

          if (error) throw error
          fetchCategories()
        } catch (err) {
          setError(err.message || 'Failed to deactivate category')
        }
      }
      return
    }

    // Custom category - delete
    if (window.confirm(`Delete "${cat.name}"? This cannot be undone.`)) {
      try {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('id', cat.id)

        if (error) throw error
        fetchCategories()
      } catch (err) {
        setError(err.message || 'Failed to delete category')
      }
    }
  }

  function startEdit(cat) {
    setEditing(cat)
    setFormData({
      name: cat.name || '',
      icon: cat.icon || ICONS[0],
      color: cat.color || COLORS[0]
    })
  }

  function startAdd() {
    setAdding(true)
    setFormData({ name: '', icon: ICONS[0], color: COLORS[0] })
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="text-sm text-slate-400">Loading categories...</div>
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

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Categories
        </h2>
        <button
          onClick={startAdd}
          className="rounded-md bg-blue-500 px-3 py-1 text-sm text-white hover:bg-blue-600"
        >
          + Add Category
        </button>
      </div>

      {/* Form */}
      {(editing || adding) && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
            {editing ? 'Edit Category' : 'Add Category'}
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className={`w-full rounded-md border ${
                  !formData.name ? 'border-red-500' : 'border-slate-300'
                } bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white`}
                placeholder="Category name"
              />
              {!formData.name && (
                <p className="mt-1 text-xs text-red-500">Category name is required</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Icon
              </label>
              <div className="grid grid-cols-10 gap-2">
                {ICONS.map(icon => (
                  <button
                    key={icon}
                    onClick={() => setFormData(prev => ({ ...prev, icon }))}
                    className={`rounded-md border p-2 text-lg ${
                      formData.icon === icon
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Color
              </label>
              <div className="grid grid-cols-10 gap-2">
                {COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => setFormData(prev => ({ ...prev, color }))}
                    className={`h-8 w-8 rounded-md border-2 ${
                      formData.color === color ? 'border-slate-900' : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={saveCategory}
                disabled={!formData.name}
                className="rounded-md bg-green-500 px-4 py-2 text-sm text-white hover:bg-green-600 disabled:opacity-50"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setEditing(null)
                  setAdding(false)
                  setFormData({ name: '', icon: ICONS[0], color: COLORS[0] })
                }}
                className="rounded-md bg-gray-500 px-4 py-2 text-sm text-white hover:bg-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Categories List */}
      {categories.length === 0 ? (
        <div className="text-center py-8">
          <div className="text-3xl mb-2">📂</div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No categories yet. Add a custom category to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {categories.map(cat => (
          <div
            key={cat.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full text-lg"
                style={{ backgroundColor: cat.color + '20', color: cat.color }}
              >
                {cat.icon || '📁'}
              </div>
              <div>
                <div className="font-medium text-slate-900 dark:text-white">
                  {cat.name}
                </div>
                <div className="text-xs text-slate-500">
                  {usageCounts.get(cat.id) || 0} entries • {cat.user_id ? 'Custom' : 'Default'}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => startEdit(cat)}
                disabled={!cat.user_id}
                className="rounded-md bg-blue-500 px-3 py-1 text-sm text-white hover:bg-blue-600 disabled:opacity-50"
              >
                Edit
              </button>
              <button
                onClick={() => deleteCategory(cat)}
                className="rounded-md bg-red-500 px-3 py-1 text-sm text-white hover:bg-red-600"
              >
                {cat.user_id ? 'Delete' : 'Deactivate'}
              </button>
            </div>
          </div>
              ))}
        </div>
      )}
    </section>
  )
}