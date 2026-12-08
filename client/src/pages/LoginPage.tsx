import { useState, type SubmitEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BrandMark } from '@/components/layout/BrandMark'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'
import { signIn, type SignInFailure } from '@/services/auth'

type FieldErrors = { email?: string; password?: string }

const messages: Record<SignInFailure, string> = {
  invalid: 'Email or password is incorrect',
  network: 'Could not reach the server, try again',
  unexpected: 'Sign-in failed, please try again.',
}

/** Sign In: the same for Admin and Viewer. On success the person lands on the Dashboard. */
export function LoginPage() {
  const navigate = useNavigate()
  const { status, expired } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  // While true the button is disabled, which is what stops a second sign-in: a form whose submit button
  // is disabled doesn't submit on Enter either (HTML's implicit submission rule).
  const [busy, setBusy] = useState(false)

  if (status === 'signed-in') return <Navigate to="/dashboard" replace />

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    // Always cancel the browser's own submit: it would send the form by GET and put the password
    // in the address bar and the browser history.
    event.preventDefault()

    // Empty fields are caught here, before anything is sent. An email of only spaces counts as empty;
    // a password is taken exactly as typed.
    const errors: FieldErrors = {}
    if (email.trim() === '') errors.email = 'Enter your email.'
    if (password === '') errors.password = 'Enter your password.'
    setFieldErrors(errors)
    setFormError('')
    if (errors.email || errors.password) return

    setBusy(true)
    try {
      const result = await signIn(email, password)
      if (result.ok) {
        navigate('/dashboard', { replace: true })
        return
      }
      setFormError(messages[result.reason])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <BrandMark />

        <div className="rounded-xl border bg-card p-6">
          <div className="mb-6 flex flex-col gap-1">
            <h1 className="text-xl font-semibold">Sign in</h1>
            <p className="text-sm text-muted-foreground">Accounts are set up by an administrator.</p>
          </div>

          {expired && (
            <p role="status" className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm text-foreground">
              Your sign-in has expired. Please sign in again.
            </p>
          )}

          <form method="post" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field data-invalid={fieldErrors.email ? true : undefined}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                />
                <FieldError id="email-error">{fieldErrors.email}</FieldError>
              </Field>
              <Field data-invalid={fieldErrors.password ? true : undefined}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                />
                <FieldError id="password-error">{fieldErrors.password}</FieldError>
              </Field>
            </FieldGroup>

            {/* The message for the whole form. Its height is kept so the button doesn't jump when it appears. */}
            <div role="alert" className="min-h-5 text-sm text-destructive">
              {formError}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy} aria-busy={busy || undefined}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
