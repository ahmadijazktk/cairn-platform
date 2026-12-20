import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, TextAreaField } from '@/components/ui/Form'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { communityApi } from './communityApi'
import { reportReasonLabels } from './meta'
import type { ReportReason } from './types'

interface ReportDialogProps {
  open: boolean
  onClose: () => void
  targetType: 'post' | 'comment'
  targetId: string
}

/** Sends a report to the moderators. Each member can report a piece of content once. */
export function ReportDialog({ open, onClose, targetType, targetId }: ReportDialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function submit() {
    if (!reason || pending) return
    setPending(true)
    setError(null)
    try {
      await communityApi.report(targetType, targetId, reason, details.trim())
      setDone(true)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ALREADY_REPORTED') setDone(true)
      setError(err instanceof ApiError ? (err.fieldErrors.details ?? err.message) : 'The report didn’t send. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const close = () => {
    onClose()
    setReason(null)
    setDetails('')
    setError(null)
    setDone(false)
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={done ? 'Thanks for letting us know' : `Report this ${targetType === 'post' ? 'post' : 'reply'}`}
      description={done ? undefined : 'Moderators review every report. The author is not told who reported them.'}
    >
      {done ? (
        <>
          <p className="text-[0.9375rem] leading-relaxed text-ink-muted">
            {error ?? 'A moderator will review it. Content that several members report is hidden until it has been reviewed.'}
          </p>
          <div className="mt-6 flex justify-end">
            <Button onClick={close}>Close</Button>
          </div>
        </>
      ) : (
        <>
          <fieldset>
            <legend className="text-sm font-medium text-ink">What’s the problem?</legend>
            <div className="mt-2 grid gap-1.5">
              {(Object.keys(reportReasonLabels) as ReportReason[]).map((r) => (
                <label key={r} className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ring-1', reason === r ? 'bg-lavender/10 ring-lavender-ink/40' : 'ring-line hover:ring-line-strong')}>
                  <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-4 accent-[var(--color-ink)]" />
                  {reportReasonLabels[r]}
                </label>
              ))}
            </div>
          </fieldset>
          <TextAreaField
            label="Details"
            optional={reason !== 'other'}
            hint={reason === 'other' ? 'Tell the moderators what is wrong.' : undefined}
            maxLength={500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="mt-4 [&_textarea]:min-h-20"
          />
          {error && (
            <FormAlert tone="error" className="mt-4">
              {error}
            </FormAlert>
          )}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} aria-disabled={!reason || pending || undefined}>
              {pending ? 'Sending…' : 'Send report'}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  )
}
