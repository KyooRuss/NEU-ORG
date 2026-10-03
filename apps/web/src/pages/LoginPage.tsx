import { Lock, Mail } from 'lucide-react'
import { useState } from 'react'

import { NEU_EMAIL_DOMAIN, signInWithGoogle, signInWithTestAccount } from '../lib/auth'
import { supabase } from '../lib/supabase'

// After a successful sign-in App switches to the signed-in page automatically,
// so this page only needs to show progress and errors.
export default function LoginPage({ initialError }: { initialError: string | null }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState<'google' | 'test' | null>(null)
  const [error, setError] = useState<string | null>(initialError)

  async function handleGoogle() {
    setError(null)
    setLoading('google')
    const message = await signInWithGoogle()
    // On success the browser is already leaving for Google; keep the spinner.
    if (message) {
      setError(message)
      setLoading(null)
    }
  }

  async function handleTestLogin() {
    setError(null)
    setLoading('test')
    setError(await signInWithTestAccount(email, password))
    setLoading(null)
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-r from-brand-navy to-brand-blue px-4 py-10">
      <div className="w-full max-w-md rounded-xl bg-surface px-8 py-12 shadow-2xl sm:px-12">
        <div className="mb-10 flex items-center justify-center gap-1">
          {/* TODO: replace with the OrgFinder logo image. */}
          <div
            aria-hidden="true"
            className="size-12 shrink-0 rounded-full bg-linear-to-br from-violet-500 via-brand-blue to-sky-400"
          />
          <div>
            <p className="text-4xl leading-none font-bold tracking-tight text-brand-navy">
              RGFINDER
            </p>
            <p className="mt-1 text-[11px] text-zinc-600">Manage and Track Organizations</p>
          </div>
        </div>

        {!supabase && (
          <p role="status" className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Supabase is not configured. Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>apps/web/.env.local</code> to enable
            login.
          </p>
        )}

        <p className="mb-4 text-center text-sm text-zinc-600">
          Sign in with your NEU Google account (@{NEU_EMAIL_DOMAIN}).
        </p>

        <button
          type="button"
          onClick={() => void handleGoogle()}
          disabled={loading !== null || !supabase}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white text-sm font-medium text-zinc-900 shadow-sm transition hover:bg-zinc-50 disabled:opacity-60"
        >
          <GoogleIcon />
          {loading === 'google' ? 'Redirecting to Google…' : 'Continue with Google'}
        </button>

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {import.meta.env.DEV && (
          <form
            className="mt-8"
            onSubmit={(event) => {
              event.preventDefault()
              void handleTestLogin()
            }}
          >
            <div className="mb-4 flex items-center gap-3 text-xs text-zinc-500">
              <span className="h-px flex-1 bg-zinc-300" />
              Developer test login
              <span className="h-px flex-1 bg-zinc-300" />
            </div>

            <div className="space-y-4">
              <label className="flex h-11 items-center gap-3 rounded-md border border-zinc-300 bg-field px-3 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
                <Mail size={16} className="shrink-0 text-zinc-800" aria-hidden="true" />
                <span className="sr-only">Email address</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={`test.admin@${NEU_EMAIL_DOMAIN}`}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-500"
                />
              </label>

              <label className="flex h-11 items-center gap-3 rounded-md border border-zinc-300 bg-field px-3 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
                <Lock size={16} className="shrink-0 text-zinc-800" aria-hidden="true" />
                <span className="sr-only">Password</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-500"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading !== null || !supabase}
              className="mt-6 h-11 w-full rounded-full bg-linear-to-r from-brand-navy to-brand-blue text-sm font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
            >
              {loading === 'test' ? 'Logging in…' : 'Login'}
            </button>
            <p className="mt-3 text-center text-xs text-zinc-500">
              Only shown while running <code>npm run dev</code>.
            </p>
          </form>
        )}
      </div>
    </main>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
