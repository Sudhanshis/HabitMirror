import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const canInit =
  typeof supabaseUrl === 'string' &&
  /^https?:\/\//.test(supabaseUrl) &&
  typeof supabaseAnonKey === 'string' &&
  supabaseAnonKey.length > 0

/**
 * Supabase client instance.
 * Will be `null` until valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set.
 */
export const supabase = canInit ? createClient(supabaseUrl, supabaseAnonKey) : null

function getErrorMessage(err) {
  if (!err) return 'Unknown error'
  return err.message || String(err)
}

export async function signIn({ email, password }) {
  if (!supabase) throw new Error('Supabase is not configured. Check .env variables.')
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (error) throw new Error(getErrorMessage(error))
  return data
}

export async function signUp({ fullName, email, password }) {
  if (!supabase) throw new Error('Supabase is not configured. Check .env variables.')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  })
  if (error) throw new Error(getErrorMessage(error))
  return data
}

export async function signOut() {
  if (!supabase) throw new Error('Supabase is not configured. Check .env variables.')
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(getErrorMessage(error))
}

export async function resetPassword(email) {
  if (!supabase) throw new Error('Supabase is not configured. Check .env variables.')
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    // Ensures the user returns to your app after clicking the email link
    // (exact route depends on your Supabase redirect settings).
    redirectTo: `${window.location.origin}/login`,
  })
  if (error) throw new Error(getErrorMessage(error))
  return data
}

export default supabase
