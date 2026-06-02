import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCurrency } from '../hooks/CurrencyContext'
import jsPDF from 'jspdf'

function toYYYYMMDD(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function Export() {
  const { formatCurrency } = useCurrency()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [categories, setCategories] = useState([])

  useEffect(() => {
    fetchCategories()
  }, [])

  async function fetchCategories() {
    if (!supabase) return

    try {
      const { data: cats, error } = await supabase
        .from('categories')
        .select('id, name')
        .order('name')

      if (error) throw error
      setCategories(cats || [])
    } catch (err) {
      console.error('Failed to load categories:', err)
    }
  }

  async function fetchEntries() {
    if (!supabase) return []

    const { data: userData } = await supabase.auth.getUser()
    const user = userData?.user
    if (!user) throw new Error('Not logged in')

    let query = supabase
      .from('waste_entries')
      .select(`
        id,
        amount,
        entry_date,
        entry_time,
        description,
        categories (
          name
        )
      `)
      .eq('user_id', user.id)
      .order('entry_date', { ascending: false })

    if (dateFrom) query = query.gte('entry_date', dateFrom)
    if (dateTo) query = query.lte('entry_date', dateTo)
    if (categoryFilter) query = query.eq('category_id', categoryFilter)

    const { data, error } = await query
    if (error) throw error

    return data || []
  }

  async function exportCSV() {
    setLoading(true)
    setError('')

    try {
      const entries = await fetchEntries()

      const csv = [
        ['Date', 'Time', 'Category', 'Description', 'Amount'],
        ...entries.map(e => [
          e.entry_date,
          e.entry_time || '',
          e.categories?.name || 'Unknown',
          e.description || '',
          e.amount
        ])
      ].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')

      const blob = new Blob([csv], { type: 'text/csv' })
      downloadBlob(blob, 'waste_entries.csv')
    } catch (err) {
      setError(err.message || 'Failed to export CSV')
    } finally {
      setLoading(false)
    }
  }

  async function exportJSON() {
    setLoading(true)
    setError('')

    try {
      const entries = await fetchEntries()

      const json = JSON.stringify(entries, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      downloadBlob(blob, 'waste_entries.json')
    } catch (err) {
      setError(err.message || 'Failed to export JSON')
    } finally {
      setLoading(false)
    }
  }

  async function exportPDF() {
    setLoading(true)
    setError('')

    try {
      const entries = await fetchEntries()

      const doc = new jsPDF()
      doc.setFontSize(16)
      doc.text('Waste Entries Export', 20, 20)

      if (dateFrom || dateTo) {
        doc.setFontSize(12)
        doc.text(`Period: ${dateFrom || 'All time'} to ${dateTo || 'Now'}`, 20, 35)
      }

      doc.setFontSize(10)
      let y = 50

      // Table header
      doc.text('Date', 20, y)
      doc.text('Category', 60, y)
      doc.text('Description', 100, y)
      doc.text('Amount', 160, y)
      y += 10

      // Table rows
      entries.forEach(entry => {
        if (y > 270) {
          doc.addPage()
          y = 20
        }

        doc.text(entry.entry_date, 20, y)
        doc.text((entry.categories?.name || 'Unknown').substring(0, 15), 60, y)
        doc.text((entry.description || '').substring(0, 20), 100, y)
        doc.text(formatCurrency(entry.amount), 160, y)
        y += 8
      })

      // Summary
      const total = entries.reduce((sum, e) => sum + Number(e.amount || 0), 0)
      y += 10
      doc.setFontSize(12)
      doc.text(`Total Entries: ${entries.length}`, 20, y)
      doc.text(`Total Amount: ${formatCurrency(total)}`, 20, y + 10)

      doc.save('waste_entries.pdf')
    } catch (err) {
      setError(err.message || 'Failed to export PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
      {error && (
        <div className="mb-4 rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
        Export Data
      </h2>

      {/* Filters */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Filters</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          onClick={exportCSV}
          disabled={loading}
          className="rounded-md bg-green-500 px-4 py-3 text-sm font-medium text-white hover:bg-green-600 disabled:opacity-50"
        >
          📊 Export CSV
        </button>
        <button
          onClick={exportJSON}
          disabled={loading}
          className="rounded-md bg-blue-500 px-4 py-3 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50"
        >
          📄 Export JSON
        </button>
        <button
          onClick={exportPDF}
          disabled={loading}
          className="rounded-md bg-red-500 px-4 py-3 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
        >
          📕 Export PDF
        </button>
      </div>

      {loading && (
        <div className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
          Generating export...
        </div>
      )}

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          💡 <strong>Tip:</strong> Use filters above to export specific date ranges or categories. All exports are generated locally in your browser.
        </p>
      </div>
    </section>
  )
}