import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react'
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useState,
} from 'react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

/** Shared look for text inputs, selects and text areas. */
export const controlClass =
  'w-full rounded-xl bg-surface text-[0.9375rem] text-ink shadow-soft ring-1 ring-line outline-none ' +
  'transition-shadow duration-150 placeholder:text-ink-muted/70 hover:ring-line-strong ' +
  'focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-muted ' +
  'aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/70'

interface FieldIds {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  /** Shown at the right of the label row, e.g. "Forgot password?". */
  labelAside?: ReactNode
  className?: string
  children: (ids: FieldIds) => ReactNode
}

/** A label, the control, a hint and an error message, wired together for screen readers. */
export function Field({ label, hint, error, optional, labelAside, className, children }: FieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {optional && <span className="ml-1.5 font-normal text-ink-muted">(optional)</span>}
        </label>
        {labelAside}
      </div>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-sm text-danger">
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          {error}
        </p>
      )}
      {hint && (
        <div id={hintId} className="mt-2 text-[0.8125rem] leading-relaxed text-ink-muted">
          {hint}
        </div>
      )}
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>

interface TextFieldProps extends InputProps {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  labelAside?: ReactNode
  /** Small fixed text inside the start of the input, e.g. "github.com/". */
  prefix?: string
}

export function TextField({ label, hint, error, optional, labelAside, className, prefix, ...props }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} labelAside={labelAside} className={className}>
      {(ids) =>
        prefix ? (
          <div className="relative">
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[0.9375rem] text-ink-muted"
            >
              {prefix}
            </span>
            <input {...ids} {...props} className={cn(controlClass, 'h-12 pr-4')} style={{ paddingLeft: `calc(1rem + ${prefix.length}ch)` }} />
          </div>
        ) : (
          <input {...ids} {...props} className={cn(controlClass, 'h-12 px-4')} />
        )
      }
    </Field>
  )
}

export function PasswordField({ label, hint, error, labelAside, className, ...props }: Omit<TextFieldProps, 'type' | 'prefix'>) {
  const [visible, setVisible] = useState(false)

  return (
    <Field label={label} hint={hint} error={error} labelAside={labelAside} className={className}>
      {(ids) => (
        <div className="relative">
          <input
            {...ids}
            {...props}
            type={visible ? 'text' : 'password'}
            autoCapitalize="none"
            spellCheck={false}
            className={cn(controlClass, 'h-12 pr-12 pl-4')}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sunken hover:text-ink"
          >
            {visible ? (
              <EyeOff aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
            ) : (
              <Eye aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
            )}
          </button>
        </div>
      )}
    </Field>
  )
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  maxLength: number
}

/** A text area with a live character count. */
export function TextAreaField({ label, hint, error, optional, className, maxLength, value, ...props }: TextAreaFieldProps) {
  const length = typeof value === 'string' ? value.length : 0
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      optional={optional}
      className={className}
      labelAside={
        <span className={cn('text-xs tabular-nums', length > maxLength * 0.9 ? 'text-ink' : 'text-ink-muted')}>
          {length}/{maxLength}
        </span>
      }
    >
      {(ids) => (
        <textarea
          {...ids}
          {...props}
          value={value}
          maxLength={maxLength}
          className={cn(controlClass, 'min-h-28 resize-y px-4 py-3 leading-relaxed')}
        />
      )}
    </Field>
  )
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  children: ReactNode
}

export function SelectField({ label, hint, error, optional, className, children, ...props }: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} className={className}>
      {(ids) => (
        <select {...ids} {...props} className={cn(controlClass, 'h-12 cursor-pointer px-4')}>
          {children}
        </select>
      )}
    </Field>
  )
}

const alertTones = {
  error: { icon: AlertCircle, className: 'bg-danger/8 text-ink ring-danger/25 [&_svg]:text-danger' },
  success: { icon: CheckCircle2, className: 'bg-success/8 text-ink ring-success/25 [&_svg]:text-success' },
  info: { icon: Info, className: 'bg-sunken text-ink ring-line [&_svg]:text-accent-ink' },
}

/** A message above or below a form. Errors are announced immediately; others politely. */
export function FormAlert({
  tone,
  title,
  children,
  className,
}: {
  tone: keyof typeof alertTones
  title?: string
  children?: ReactNode
  className?: string
}) {
  const { icon: Icon, className: toneClass } = alertTones[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-xl px-4 py-3 text-sm leading-relaxed ring-1', toneClass, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-[1.125rem] shrink-0" strokeWidth={2} />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'text-ink-muted')}>{children}</div>}
      </div>
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)}
    />
  )
}

interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pending: boolean
  pendingLabel: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'primary' | 'secondary'
}

/**
 * A submit button that shows progress. It stays enabled (and fully opaque) while
 * pending; useFormAction ignores repeat submissions.
 */
export function SubmitButton({ pending, pendingLabel, children, ...props }: SubmitButtonProps) {
  return (
    <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending || undefined} {...props}>
      {pending ? (
        <>
          <Spinner />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
