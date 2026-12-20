import { ArrowRight } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { FormAlert, PasswordField, SubmitButton, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useFormAction } from '@/lib/useFormAction'
import { AuthLayout } from './AuthLayout'
import { useAuth } from './authContext'
import type { RedirectState } from './RouteGuards'
import { collectErrors, emailError } from './validation'

export interface SignInNotice {
  notice?: string
}

const linkClass = 'rounded-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

export function SignInPage() {
  const { signIn } = useAuth()
  const location = useLocation()
  const state = location.state as (RedirectState & SignInNotice) | null
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const errors = collectErrors({
      email: emailError(email),
      password: password ? undefined : 'Enter your password.',
    })
    if (!check(errors)) return
    // On success the route guard sends the user on to where they were heading.
    await run(() => signIn(email.trim(), password))
  }

  return (
    <AuthLayout
      title="Sign in to CAIRN"
      description="Welcome back. Sign in to pick up your goals, progress and the path you’re exploring."
      aside="welcome"
      pageTitle="Sign in"
      footer={
        <p>
          New to CAIRN?{' '}
          <Link to={routes.signUp} state={location.state} className={linkClass}>
            Create an account
          </Link>
        </p>
      }
    >
      {state?.notice && (
        <FormAlert tone="success" title={state.notice} className="mb-6" />
      )}
      {state?.from && !state.notice && (
        <FormAlert tone="info" className="mb-6">
          Please sign in to continue to that page.
        </FormAlert>
      )}

      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}

        <TextField
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          error={fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value)
            clearFieldError('email')
          }}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          error={fieldErrors.password}
          labelAside={
            <Link to={routes.forgotPassword} className="rounded-sm text-sm text-ink-muted hover:text-ink">
              Forgot password?
            </Link>
          }
          onChange={(event) => {
            setPassword(event.target.value)
            clearFieldError('password')
          }}
        />

        <SubmitButton pending={pending} pendingLabel="Signing in…" size="lg" className="w-full">
          Sign in
          <ArrowRight aria-hidden />
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
