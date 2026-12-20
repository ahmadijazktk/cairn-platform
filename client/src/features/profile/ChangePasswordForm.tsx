import { type FormEvent, useState } from 'react'
import { FormAlert, PasswordField, SubmitButton } from '@/components/ui/Form'
import { PasswordRules } from '@/features/auth/PasswordRules'
import type { MessageResponse } from '@/features/auth/types'
import { collectErrors, passwordError } from '@/features/auth/validation'
import { api } from '@/lib/api'
import { useFormAction } from '@/lib/useFormAction'

const empty = { currentPassword: '', newPassword: '', confirmPassword: '' }

export function ChangePasswordForm() {
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()
  const [form, setForm] = useState(empty)
  const [done, setDone] = useState<string | null>(null)

  const update = (name: keyof typeof empty, value: string) => {
    setForm((current) => ({ ...current, [name]: value }))
    clearFieldError(name)
    setDone(null)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const errors = collectErrors({
      currentPassword: form.currentPassword ? undefined : 'Enter your current password.',
      newPassword:
        passwordError(form.newPassword) ??
        (form.newPassword === form.currentPassword ? 'Choose a password different from your current one.' : undefined),
      confirmPassword: !form.confirmPassword
        ? 'Confirm your new password.'
        : form.confirmPassword !== form.newPassword
          ? 'Passwords do not match.'
          : undefined,
    })
    if (!check(errors)) return

    const result = await run(() => api<MessageResponse>('/auth/change-password', { method: 'POST', body: form }))
    if (result) {
      setForm(empty)
      setDone(result.message)
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      {formError && <FormAlert tone="error" title={formError} />}
      <PasswordField
        label="Current password"
        name="currentPassword"
        autoComplete="current-password"
        value={form.currentPassword}
        error={fieldErrors.currentPassword}
        onChange={(event) => update('currentPassword', event.target.value)}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <PasswordField
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          value={form.newPassword}
          error={fieldErrors.newPassword}
          onChange={(event) => update('newPassword', event.target.value)}
        />
        <PasswordField
          label="Confirm new password"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
        />
      </div>
      <div className="text-[0.8125rem] text-ink-muted">
        <PasswordRules password={form.newPassword} />
      </div>
      {done && <FormAlert tone="success" title={done} />}
      <SubmitButton pending={pending} pendingLabel="Updating…" variant="secondary">
        Update password
      </SubmitButton>
    </form>
  )
}
