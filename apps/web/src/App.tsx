import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

import { isNeuEmail, NOT_NEU_MESSAGE, takeAuthErrorFromUrl } from './lib/auth'
import { supabase } from './lib/supabase'
import LoginPage from './pages/LoginPage'
import SignedInPage from './pages/SignedInPage'

// Read before the first render so React StrictMode's double render can't lose it.
const errorFromRedirect = takeAuthErrorFromUrl()

// TODO(Step 5): add routing and show the dashboard based on the user's role.
export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabase !== null)
  const [authError, setAuthError] = useState<string | null>(errorFromRedirect)

  useEffect(() => {
    if (!supabase) return
    const client = supabase

    // Fires once right away with the saved session, then on every sign-in/out.
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession && !isNeuEmail(nextSession.user.email)) {
        // Backup check for accounts made before the NEU-only hook was enabled.
        // Supabase advises against awaiting auth calls inside this callback.
        setAuthError(NOT_NEU_MESSAGE)
        setTimeout(() => void client.auth.signOut(), 0)
        setSession(null)
      } else {
        setSession(nextSession)
      }
      setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface text-sm text-zinc-600">
        Loading…
      </main>
    )
  }

  return session ? <SignedInPage session={session} /> : <LoginPage initialError={authError} />
}
