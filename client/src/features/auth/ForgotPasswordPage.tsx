import { ArrowLeft, MailCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { FormAlert, SubmitButton, TextField } from '@/components/ui/Form'
import { IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { api } from '@/lib/api'
import { useFormAction } from '@/lib/useFormAction'
import { AuthLayout } from './AuthLayout'
import { collectErrors, emailError } from './validation'

interface ForgotPasswordResponse {
  message: string
  /** Whether this server is configured to send email at all (not about the account). */
  emailDelivery: 'enabled' | 'disabled'
}

const backLink = (
  <Link to={routes.signIn} className="inline-flex items-center gap-1.5 rounded-sm font-medium text-ink hover:underline">
    <ArrowLeft aria-hidden className="size-4" />
    Back to sign in
  </Link>
)

export function ForgotPasswordPage() {
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!check(collectErrors({ email: emailError(email) }))) return
    const response = await run(() =>
      api<ForgotPasswordResponse>('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } }),
    )
    if (response) setResult(response)
  }

  if (result) {
    return (
      <AuthLayout
        title="Check your email"
        aside="recover"
        pageTitle="Reset your password"
        description={
          <>
            If an account exists for <strong className="font-medium text-ink">{email.trim()}</strong>, we’ve sent a
            link to reset its password. The link works once and expires in 30 minutes.
          </>
        }
        footer={backLink}
      >
        {result.emailDelivery === 'disabled' ? (
          <FormAlert tone="info" title="Email sending isn’t set up on this server yet">
            No email was sent. The site administrator needs to add SMTP settings to the API server (see{' '}
            <code className="font-mono text-[0.8125rem]">server/.env.example</code>). While developing locally, the
            reset link is printed in the API server’s log instead.
          </FormAlert>
        ) : (
          <div className="flex items-start gap-4 rounded-2xl bg-surface p-5 shadow-soft ring-1 ring-line">
            <IconTile icon={MailCheck} tone="lavender" />
            <p className="text-sm leading-relaxed text-ink-muted">
              Can’t find it? Check your spam folder, or make sure you typed the address you signed up with.
            </p>
          </div>
        )}
        <Button variant="secondary" className="mt-6" onClick={() => setResult(null)}>
          Use a different email
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Reset your password"
      aside="recover"
      description="Enter the email you signed up with and we’ll send you a link to choose a new password."
      footer={backLink}
    >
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
        <SubmitButton pending={pending} pendingLabel="Sending…" size="lg" className="w-full">
          Send reset link
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
