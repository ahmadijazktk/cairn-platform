import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { passwordRules } from './validation'

/** The password requirements, each ticked off as it is met. */
export function PasswordRules({ password, id }: { password: string; id?: string }) {
  return (
    <ul id={id} className="flex flex-wrap gap-x-4 gap-y-1.5">
      {passwordRules.map((rule) => {
        const met = rule.test(password)
        return (
          <li key={rule.id} className={cn('inline-flex items-center gap-1.5', met ? 'text-ink' : 'text-ink-muted')}>
            <span
              aria-hidden
              className={cn(
                'flex size-4 items-center justify-center rounded-full transition-colors',
                met ? 'bg-success text-canvas' : 'ring-1 ring-line-strong',
              )}
            >
              {met && <Check className="size-3" strokeWidth={3} />}
            </span>
            {rule.label}
            <span className="sr-only">{met ? '(done)' : '(not yet)'}</span>
          </li>
        )
      })}
    </ul>
  )
}
