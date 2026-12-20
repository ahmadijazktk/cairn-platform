import { ArrowUp } from 'lucide-react'
import { Spinner } from '@/components/ui/Form'
import { cn } from '@/lib/cn'
import type { Allowance } from './aiApi'
import { type AssistantMode, assistantModes, modeLabels } from './types'

interface ComposerProps {
  value: string
  onChange: (value: string) => void
  mode: AssistantMode
  onModeChange: (mode: AssistantMode) => void
  onSend: (text: string) => void
  pending: boolean
  disabled: boolean
  maxChars: number | null
  allowance: Allowance | null
}

/** Mode choice, message box and send. Enter sends; Shift+Enter adds a line. */
export function Composer({ value, onChange, mode, onModeChange, onSend, pending, disabled, maxChars, allowance }: ComposerProps) {
  const text = value.trim()
  const tooLong = maxChars !== null && value.length > maxChars
  const outOfAllowance = allowance !== null && allowance.remaining === 0
  const blocked = disabled || outOfAllowance
  const canSend = !blocked && !pending && text.length > 0 && !tooLong

  const submit = () => {
    if (canSend) onSend(text)
  }

  return (
    <div>
      <div role="radiogroup" aria-label="What kind of help" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2">
        {assistantModes.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            title={modeLabels[m].hint}
            onClick={() => onModeChange(m)}
            className={cn(
              'h-8 shrink-0 rounded-md px-3 text-[0.8125rem] whitespace-nowrap transition-colors',
              mode === m ? 'bg-ink font-medium text-canvas' : 'text-ink-muted ring-1 ring-line hover:text-ink hover:ring-line-strong',
            )}
          >
            {modeLabels[m].label}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className={cn('rounded-xl bg-surface ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-lavender-ink', blocked && 'opacity-70')}
      >
        <label htmlFor="assistant-input" className="sr-only">
          Your message
        </label>
        <textarea
          id="assistant-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          rows={2}
          disabled={blocked}
          placeholder={disabled ? 'The assistant is not available right now.' : modeLabels[mode].hint}
          aria-describedby="assistant-input-meta"
          className="block max-h-56 min-h-14 w-full resize-none bg-transparent px-4 pt-3 text-[0.9375rem] leading-relaxed text-ink outline-none [field-sizing:content] placeholder:text-ink-muted disabled:cursor-not-allowed"
        />
        <div className="flex items-center justify-between gap-3 px-3 pb-2">
          <p id="assistant-input-meta" className="min-w-0 truncate text-xs text-ink-muted">
            {outOfAllowance ? (
              <span className="text-ink">You’ve used today’s messages. They reset at midnight UTC.</span>
            ) : tooLong ? (
              <span className="text-danger">
                {value.length.toLocaleString()} / {maxChars!.toLocaleString()} characters: shorten your message.
              </span>
            ) : (
              <>
                {allowance && `${allowance.remaining} of ${allowance.limit} messages left today`}
                {allowance && maxChars !== null && value.length > maxChars * 0.8 && ' · '}
                {maxChars !== null && value.length > maxChars * 0.8 && `${value.length.toLocaleString()} / ${maxChars.toLocaleString()}`}
              </>
            )}
          </p>
          <button
            type="submit"
            aria-disabled={!canSend || undefined}
            aria-label={pending ? 'Sending' : 'Send message'}
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors',
              canSend ? 'bg-ink text-canvas hover:bg-ink/90' : 'bg-sunken text-ink-muted',
            )}
          >
            {pending ? <Spinner /> : <ArrowUp aria-hidden className="size-4" strokeWidth={2.25} />}
          </button>
        </div>
      </form>
    </div>
  )
}
