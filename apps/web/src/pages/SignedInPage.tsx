import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

import { supabase } from '../lib/supabase'

type Profile = { full_name: string | null; role: string }

// TODO(Step 5): replace with the admin/officer dashboard.
// For now this confirms sign-in works and the user's profile row is readable.
export default function SignedInPage({ session }: { session: Session }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const userId = session.user.id

  useEffect(() => {
    supabase
      ?.from('profiles')
      .select('full_name, role')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setProfile(data)
      })
  }, [userId])

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-r from-brand-navy to-brand-blue px-4 py-10">
      <div className="w-full max-w-md rounded-xl bg-surface px-8 py-12 shadow-2xl sm:px-12">
        <h1 className="text-2xl font-semibold text-brand-navy">You&apos;re signed in</h1>
        <p className="mt-1 text-sm text-zinc-600">{session.user.email}</p>

        <div className="mt-6 rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm">
          {error ? (
            <p className="text-red-700">Could not load profile: {error}</p>
          ) : profile ? (
            <>
              <p className="font-medium text-zinc-900">{profile.full_name ?? 'No name yet'}</p>
              <p className="mt-1 text-zinc-600 capitalize">Role: {profile.role}</p>
            </>
          ) : (
            <p className="text-zinc-500">Loading profile…</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void supabase?.auth.signOut()}
          className="mt-6 h-11 w-full rounded-full bg-linear-to-r from-brand-navy to-brand-blue text-sm font-semibold text-white shadow-md transition hover:opacity-95"
        >
          Sign out
        </button>
      </div>
    </main>
  )
}
