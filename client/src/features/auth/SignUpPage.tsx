import { ArrowRight } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { FormAlert, PasswordField, SubmitButton, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { isCareerSlug } from '@/features/careers/taxonomy'
import { useFormAction } from '@/lib/useFormAction'
import { AuthLayout } from './AuthLayout'
import { type SignUpInput, useAuth } from './authContext'
import { CareerPathSelect } from './CareerPathSelect'
import { PasswordRules } from './PasswordRules'
import { collectErrors, emailError, passwordError } from './validation'

const linkClass = 'rounded-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

export function SignUpPage() {
  const { signUp } = useAuth()
  const location = useLocation()
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()

  // A "Get started" link from a path page can pre-select that path (?path=slug).
  const requestedPath = new URLSearchParams(location.search).get('path')
  const presetPath = isCareerSlug(requestedPath) ? requestedPath : ''
  const [form, setForm] = useState<SignUpInput>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    careerPath: presetPath,
  })

  const update = (name: keyof SignUpInput, value: string) => {
    setForm((current) => ({ ...current, [name]: value }))
    clearFieldError(name)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const errors = collectErrors({
      fullName: form.fullName.trim().length < 2 ? 'Enter your full name.' : undefined,
      email: emailError(form.email),
      password: passwordError(form.password),
      confirmPassword: !form.confirmPassword
        ? 'Confirm your password.'
        : form.confirmPassword !== form.password
          ? 'Passwords do not match.'
          : undefined,
    })
    if (!check(errors)) return
    // On success the route guard moves the new user on to their dashboard.
    await run(() => signUp({ ...form, fullName: form.fullName.trim(), email: form.email.trim() }))
  }

  return (
    <AuthLayout
      title="Create your CAIRN account"
      description="It takes a minute. You can add your skills, goals and links to your profile afterwards."
      aside="join"
      pageTitle="Create an account"
      footer={
        <p>
          Already have an account?{' '}
          <Link to={routes.signIn} state={location.state} className={linkClass}>
            Sign in
          </Link>
        </p>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}

        <TextField
          label="Full name"
          name="fullName"
          autoComplete="name"
          value={form.fullName}
          error={fieldErrors.fullName}
          onChange={(event) => update('fullName', event.target.value)}
        />
        <TextField
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          error={fieldErrors.email}
          hint="You’ll use this to sign in."
          onChange={(event) => update('email', event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={form.password}
          error={fieldErrors.password}
          hint={<PasswordRules password={form.password} />}
          onChange={(event) => update('password', event.target.value)}
        />
        <PasswordField
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
        />
        <CareerPathSelect
          name="careerPath"
          value={form.careerPath}
          error={fieldErrors.careerPath}
          hint="Not sure yet? Leave it. After signing up, the career discovery assessment can suggest paths that fit you."
          onChange={(event) => update('careerPath', event.target.value)}
        />

        <SubmitButton pending={pending} pendingLabel="Creating your account…" size="lg" className="w-full">
          Create account
          <ArrowRight aria-hidden />
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
