import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, SubmitButton, TextAreaField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useFormAction } from '@/lib/useFormAction'
import { useQuery } from '@/lib/useQuery'
import { partnersApi } from './partnersApi'

/** On a member's profile: ask them to be accountability partners, or see where things stand. */
export function PartnerButton({ memberId, name }: { memberId: string; name: string }) {
  const state = useQuery(`partner-with:${memberId}`, (signal) => partnersApi.with(memberId, signal))
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const { pending, formError, fieldErrors, run } = useFormAction()

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const result = await run(() => partnersApi.request(memberId, message.trim()))
    if (result) {
      state.replace(result)
      setOpen(false)
    }
  }

  if (!state.data) return null
  const s = state.data.state
  const linkClass = 'text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

  return (
    <div className="mt-3 text-sm">
      {s === 'none' && (
        <button type="button" onClick={() => setOpen(true)} className={linkClass}>
          Ask to be accountability partners
        </button>
      )}
      {s === 'outgoing' && <p className="text-ink-muted">Partner request sent. <Link to={routes.partners} className={linkClass}>Manage</Link></p>}
      {s === 'incoming' && (
        <p className="text-ink-muted">
          {name} asked to be your partner. <Link to={routes.partners} className={linkClass}>Respond</Link>
        </p>
      )}
      {s === 'active' && (
        <p className="text-ink-muted">
          Accountability partners. <Link to={routes.partners} className={linkClass}>See progress</Link>
        </p>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Ask ${name} to be partners`}
        description="If they accept, you each see the other’s streak and weekly progress: active days, how many things were completed and whether the weekly goal is on track. Nothing else. Either of you can stop sharing or end it at any time."
      >
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          {formError && <FormAlert tone="error" title={formError} />}
          <TextAreaField
            label="A short note"
            optional
            name="message"
            rows={3}
            maxLength={280}
            value={message}
            error={fieldErrors.message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Say what you’re working on and how you’d like to keep each other going."
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-full px-5 text-[0.9375rem] text-ink-muted hover:text-ink">
              Cancel
            </button>
            <SubmitButton pending={pending} pendingLabel="Sending…">
              Send request
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
