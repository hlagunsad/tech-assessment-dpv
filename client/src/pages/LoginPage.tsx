import type { SubmitEvent } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

// Sign In skeleton (TAH-14): the approved layout with nothing wired up yet.
// TAH-15 adds the sign-in itself: checking the fields, calling Supabase, showing the message, moving on.
export function LoginPage() {
  // A form with no handler submits by GET, which would put the password in the address bar
  // and the browser history. Until TAH-15 replaces this, pressing Sign in does nothing.
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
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

          <form method="post" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" name="email" type="email" autoComplete="username" />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" name="password" type="password" autoComplete="current-password" />
              </Field>
            </FieldGroup>

            {/* TAH-15 puts "Email or password is incorrect" here. Its height is kept so the form doesn't jump. */}
            <div role="alert" className="min-h-5 text-sm text-destructive" />

            <Button type="submit" size="lg" className="w-full">
              Sign in
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
