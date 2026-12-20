import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { api, ApiError } from '@/lib/api'

/** What other people can see, stated plainly from how CAIRN actually works. */
export function PrivacySummary() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-ink-muted">
      <div>
        <h3 className="font-medium text-ink">Seen by other signed-in members</h3>
        <p className="mt-1">
          Your name, photo and chosen career on anything you post or reply to in the community, your follower counts, and the posts themselves. Accountability partners you accept also see your streak and weekly progress.
        </p>
      </div>
      <div>
        <h3 className="font-medium text-ink">Public on the web, only if you turn it on</h3>
        <p className="mt-1">
          Your portfolio page and the portfolio projects you mark public. Portfolios start private. Your headline, bio, skills and, if you allow it, GitHub and LinkedIn links appear there too.
        </p>
      </div>
      <div>
        <h3 className="font-medium text-ink">Never shown to other members</h3>
        <p className="mt-1">
          Your email address, password, learning progress, quiz results, saved resources, assistant conversations, career discovery answers and notification settings. CAIRN staff can see your account status and activity counts to run the platform and handle reports; only admins can see your email.
        </p>
      </div>
    </div>
  )
}

/**
 * Permanently deletes the signed-in account. The server checks the password
 * again, removes the data and ends every session.
 */
export function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function close() {
    if (pending) return
    setOpen(false)
    setPassword('')
    setConfirm('')
    setError(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    if (confirm !== 'DELETE') return setError('Type DELETE in capitals to confirm.')
    if (!password) return setError('Enter your password.')
    setPending(true)
    setError(null)
    try {
      await api('/account/delete', { method: 'POST', body: { password, confirm } })
      // The server has ended every session and cleared the cookie. A full page
      // load starts the site fresh as a guest, so no signed-in page or pending
      // request can bounce to sign-in or remember this account's last page.
      window.location.replace(routes.home)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your account couldn’t be deleted. Try again.')
      setPending(false)
    }
  }

  return (
    <>
      <div className="space-y-3 text-sm leading-relaxed text-ink-muted">
        <p>Deleting your account is permanent and can’t be undone. It removes:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>your profile, portfolio and photos, and your sign-in on every device;</li>
          <li>your roadmap progress, courses, quiz attempts, projects, saved resources, study plans and streaks;</li>
          <li>your assistant conversations and career discovery results;</li>
          <li>your posts with their replies, your reactions, follows, bookmarks, reports and notifications, and any accountability partnerships.</li>
        </ul>
        <p>
          Replies you left on other people’s posts are kept as “deleted” placeholders so their conversations still make sense, with your words removed. AI usage counts stay without your name, and a record that an account was deleted stays in the staff audit log, without your email.
        </p>
        <Button variant="secondary" onClick={() => setOpen(true)} className="text-danger">
          <Trash2 aria-hidden />
          Delete my account
        </Button>
      </div>
      <Dialog open={open} onClose={close} title="Delete your account?" description="This permanently removes your CAIRN account and everything listed on the settings page. It can’t be undone.">
        <form onSubmit={submit} className="space-y-5" noValidate>
          <TextField label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <TextField label="Type DELETE to confirm" autoComplete="off" spellCheck={false} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={close}>
              Keep my account
            </Button>
            <Button type="submit" variant="secondary" aria-disabled={pending || undefined} className="text-danger ring-danger/40">
              {pending ? 'Deleting…' : 'Delete permanently'}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
