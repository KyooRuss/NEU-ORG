import { Lock, Mail } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import Modal, { primaryButton } from '../components/Modal'
import { supabase } from '../lib/supabase'

type LoginPageProps = {
  // A message from App, e.g. when a student tries to open the dashboard.
  notice: string | null
  onDismissNotice: () => void
}

export default function LoginPage({ notice, onDismissNotice }: LoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForgotPassword, setShowForgotPassword] = useState(false)

  // On success, App notices the new session and shows the dashboard.
  async function handleLogin() {
    setError(null)
    onDismissNotice()
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoading(false)

    if (error) {
      setError(error.message)
    }
  }

  const message = error ?? notice

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-r from-brand-navy to-brand-blue px-4 py-10">
      <div className="w-full max-w-md rounded-xl bg-surface px-8 py-12 shadow-2xl sm:px-12">
        <div className="mb-10 text-center">
          {/* The logo stands in for the "O" in "NEU ORG". */}
          <h1
            aria-label="NEU ORG"
            className="flex items-center justify-center text-4xl leading-none font-bold tracking-tight text-brand-navy"
          >
            <span aria-hidden="true">NEU</span>
            <img
              src="/images/neu-org-logo.png"
              alt=""
              width={44}
              height={44}
              className="ml-2 size-11 shrink-0"
            />
            <span aria-hidden="true">RG</span>
          </h1>
          <p className="mt-2 text-[11px] text-zinc-600">Manage and Track Organizations</p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleLogin()
          }}
        >
          <div className="space-y-4">
            <label className="flex h-11 items-center gap-3 rounded-md border border-zinc-300 bg-field px-3 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
              <Mail size={16} className="shrink-0 text-zinc-800" aria-hidden="true" />
              <span className="sr-only">Email address</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="Email Address"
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

          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="text-xs text-brand-blue hover:underline"
            >
              Forgot password?
            </button>
          </div>

          {message && (
            <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 h-11 w-full rounded-full bg-linear-to-r from-brand-navy to-brand-blue text-sm font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
          >
            {loading ? 'Logging in…' : 'Login'}
          </button>
        </form>
      </div>

      {showForgotPassword && (
        <ForgotPasswordModal
          initialEmail={email}
          onPasswordReset={(resetEmail) => {
            setEmail(resetEmail)
            setPassword('')
          }}
          onClose={() => setShowForgotPassword(false)}
        />
      )}
    </main>
  )
}

type RecoveryStep = 'request' | 'verify' | 'complete'
type RecoveryBusy = 'send' | 'verify' | 'resend' | null

const RESEND_SECONDS = 60
const recoveryInput =
  'mt-1 w-full rounded-md border border-zinc-300 bg-field px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20'

function ForgotPasswordModal({
  initialEmail,
  onPasswordReset,
  onClose,
}: {
  initialEmail: string
  onPasswordReset: (email: string) => void
  onClose: () => void
}) {
  const [step, setStep] = useState<RecoveryStep>('request')
  const [email, setEmail] = useState(initialEmail.trim().toLowerCase())
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [recoveryVerified, setRecoveryVerified] = useState(false)
  const [busy, setBusy] = useState<RecoveryBusy>(null)
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function sendCode(kind: 'send' | 'resend') {
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail) {
      setError('Enter your institutional email address.')
      return
    }
    setError(null)
    setMessage(null)
    setBusy(kind)
    try {
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(cleanEmail)
      if (sendError) throw sendError
      setEmail(cleanEmail)
      setStep('verify')
      setCode('')
      setNewPassword('')
      setConfirmPassword('')
      setRecoveryVerified(false)
      setCooldown(RESEND_SECONDS)
      setMessage('If an account exists for that email, a recovery code has been sent.')
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message.toLowerCase() : ''
      setError(
        detail.includes('rate limit') || detail.includes('too many')
          ? 'Too many reset requests. Please wait a minute and try again.'
          : detail.includes('network') || detail.includes('fetch')
            ? 'Check your internet connection and try again.'
            : 'We couldn’t send a recovery code. Check your email and try again.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!recoveryVerified && !/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code from your email.')
      return
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) {
      setError('Choose a password with at least 8 characters, including letters and numbers.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setError(null)
    setMessage(null)
    setBusy('verify')
    try {
      const cleanEmail = email.trim().toLowerCase()
      if (!recoveryVerified) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: code,
          type: 'recovery',
        })
        if (verifyError) {
          const detail = verifyError.message.toLowerCase()
          throw new Error(
            detail.includes('token') || detail.includes('expired')
              ? 'That code is wrong or expired. Request a new code and try again.'
              : 'We couldn’t verify that code. Please try again.',
          )
        }
        setRecoveryVerified(true)
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) {
        const detail = updateError.message.toLowerCase()
        setError(
          detail.includes('same password') || detail.includes('different from the old')
            ? 'Choose a password different from your old one.'
            : 'The password wasn’t accepted. Choose a different password and try again.',
        )
        return
      }

      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
      setRecoveryVerified(false)
      onPasswordReset(cleanEmail)
      setStep('complete')
      setMessage(
        signOutError
          ? 'Your password has been updated. Reload the page, then sign in with your new password.'
          : 'Your password has been updated. You can now use it on the web and mobile app.',
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Password reset failed. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  function handleClose() {
    if (recoveryVerified) void supabase.auth.signOut({ scope: 'local' })
    onClose()
  }

  return (
    <Modal
      title={step === 'complete' ? 'Password updated' : 'Reset your password'}
      size="sm"
      onClose={handleClose}
      footer={
        <button type="button" onClick={handleClose} className={primaryButton}>
          {step === 'complete' ? 'Done' : 'Cancel'}
        </button>
      }
    >
      {step === 'request' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void sendCode('send')
          }}
          className="space-y-4"
        >
          <p className="text-sm text-zinc-600">
            Enter your NEU email. We’ll send a recovery code if an account exists. This also works for accounts
            originally created with Google.
          </p>
          <label className="block text-sm font-medium text-zinc-700">
            Email address
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={recoveryInput}
            />
          </label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy !== null} className={primaryButton + ' w-full'}>
            {busy === 'send' ? 'Sending…' : 'Send recovery code'}
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={(event) => void handleVerify(event)} className="space-y-4">
          <p className="text-sm text-zinc-600">
            {recoveryVerified ? (
              <>Code verified for <strong className="font-medium text-zinc-800">{email}</strong>. Choose a new password.</>
            ) : (
              <>Enter the six-digit code sent to <strong className="font-medium text-zinc-800">{email}</strong>, then choose a new password.</>
            )}
          </p>
          {message && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
          {!recoveryVerified && (
            <label className="block text-sm font-medium text-zinc-700">
              Six-digit code
              <input
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className={recoveryInput}
              />
            </label>
          )}
          <label className="block text-sm font-medium text-zinc-700">
            New password
            <input
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className={recoveryInput}
            />
          </label>
          <label className="block text-sm font-medium text-zinc-700">
            Confirm new password
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={recoveryInput}
            />
          </label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy !== null} className={primaryButton + ' w-full'}>
            {busy === 'verify' ? 'Updating password…' : 'Update password'}
          </button>
          {!recoveryVerified && (
            <div className="flex items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setMessage(null)
                  setStep('request')
                }}
                className="text-brand-blue hover:underline"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={busy !== null || cooldown > 0}
                onClick={() => void sendCode('resend')}
                className="text-brand-blue hover:underline disabled:text-zinc-400 disabled:no-underline"
              >
                {busy === 'resend' ? 'Sending…' : cooldown > 0 ? 'Resend in ' + cooldown + 's' : 'Resend code'}
              </button>
            </div>
          )}
        </form>
      )}

      {step === 'complete' && message && (
        <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>
      )}
    </Modal>
  )
}
