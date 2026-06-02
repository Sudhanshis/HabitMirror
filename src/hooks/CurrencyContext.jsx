import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
]

export const CurrencyContext = createContext()

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState('INR')

  useEffect(() => {
    const loadCurrency = async () => {
      const { data } = await supabase.auth.getUser()
      const user = data?.user
      if (user) {
        const curr = user.user_metadata?.currency ?? 'INR'
        setCurrency(curr)
      }
    }
    loadCurrency()
  }, [])

  const updateCurrency = async (newCurrency) => {
    setCurrency(newCurrency)
    const { data } = await supabase.auth.getUser()
    const user = data?.user
    if (user) {
      await supabase.auth.updateUser({
        data: { currency: newCurrency }
      })
    }
  }

  const formatCurrency = (value) => {
    const curr = CURRENCIES.find(c => c.code === currency)
    const symbol = curr ? curr.symbol : '₹'
    const n = Number(value)
    if (!Number.isFinite(n)) return `${symbol}0.00`
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      maximumFractionDigits: 2,
    }).format(n)
  }

  return (
    <CurrencyContext.Provider value={{ currency, updateCurrency, formatCurrency }}>
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  const context = useContext(CurrencyContext)
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider')
  }
  return context
}