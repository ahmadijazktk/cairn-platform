import { ArrowLeft } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { FormAlert, PasswordField, SubmitButton } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { api, ApiError, type FieldErrors, SESSION_EXPIRED_EVENT } from '@/lib/api'
import { useFormAction } from '@/lib/useFormAction'
import { AuthLayout } from './AuthLayout'
import { PasswordRules } from './PasswordRules'
import type { SignInNotice } from './SignInPage'
import type { MessageResponse } from './types'
import { collectErrors, passwordError } from './validation'

/** Reset links carry the token in the #fragment, which never reaches servers or Referer headers. */
function readTokenFromHash(hash: string) {
  const token = new URLSearchParams(hash.slice(1)).get('token')
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null
}

const requestNewLink = (
  <ButtonLink to={routes.forgotPassword} variant="secondary" className="mt-6">
    Request a new link
  </ButtonLink>
)

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [token] = useState(() => readTokenFromHash(location.hash))
  const { pending, formError, fieldErrors, run, check, clearFieldError, setFormError } = useFormAction()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [linkExpired, setLinkExpired] = useState(false)

  // Once read, take the token out of the address bar and browser history.
  useEffect(() => {
    if (location.hash) navigate({ pathname: location.pathname, search: location.search }, { replace: true })
  }, [location.hash, location.pathname, location.search, navigate])

  const footer = (
    <Link to={routes.signIn} className="inline-flex items-center gap-1.5 rounded-sm font-medium text-ink hover:underline">
      <ArrowLeft aria-hidden className="size-4" />
      Back to sign in
    </Link>
  )

  if (!token || linkExpired) {
    return (
      <AuthLayout
        title={token ? 'This link has expired' : 'This reset link isn’t complete'}
        aside="recover"
        pageTitle="Reset your password"
        description={
          token
            ? 'Reset links work once and expire after 30 minutes. Request a new one and use the latest email.'
            : 'Open the link from your reset email again, or request a new one. Copying only part of the link won’t work.'
        }
        footer={footer}
      >
        {requestNewLink}
      </AuthLayout>
    )
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const errors: FieldErrors = collectErrors({
      password: passwordError(password),
      confirmPassword: !confirmPassword
        ? 'Confirm your new password.'
        : confirmPassword !== password
          ? 'Passwords do not match.'
          : undefined,
    })
    if (!check(errors)) return

    await run(async () => {
      try {
        await api<MessageResponse>('/auth/reset-password', {
          method: 'POST',
          body: { token, password, confirmPassword },
        })
      } catch (error) {
        if (error instanceof ApiError && error.code === 'RESET_TOKEN_INVALID') {
          setLinkExpired(true)
          setFormError(null)
          return
        }
        throw error
      }
      // The server signed out every session, including any in this browser.
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
      const notice: SignInNotice = { notice: 'Your password has been changed. Sign in with your new password.' }
      navigate(routes.signIn, { replace: true, state: notice })
    })
  }

  return (
    <AuthLayout
      title="Choose a new password"
      aside="recover"
      description="After this, you’ll be signed out everywhere and can sign in with your new password."
      footer={footer}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          value={password}
          error={fieldErrors.password}
          hint={<PasswordRules password={password} />}
          onChange={(event) => {
            setPassword(event.target.value)
            clearFieldError('password')
          }}
        />
        <PasswordField
          label="Confirm new password"
          name="confirmPassword"
          autoComplete="new-password"
          value={confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            clearFieldError('confirmPassword')
          }}
        />
        <SubmitButton pending={pending} pendingLabel="Saving…" size="lg" className="w-full">
          Save new password
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
