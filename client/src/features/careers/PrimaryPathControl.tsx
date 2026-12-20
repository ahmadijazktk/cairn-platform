import { Check, Flag } from 'lucide-react'
import { useState } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { careersApi, useCareerSummary } from './careersApi'

interface PrimaryPathControlProps {
  slug: string
  title: string
  /** Called after the primary path changes, for pages that show progress. */
  onChanged?: () => void
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/**
 * Lets a learner make a path their primary direction. Replacing an existing
 * primary path asks for confirmation first; guests are offered sign-up instead.
 */
export function PrimaryPathControl({ slug, title, onChanged, size = 'md', className }: PrimaryPathControlProps) {
  const { status, user, setUser } = useAuth()
  const current = user?.profile.careerPath ?? null
  const { career: currentCareer } = useCareerSummary(current)
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status !== 'authenticated' || !user) {
    return (
      <ButtonLink to={`${routes.signUp}?path=${slug}`} size={size} className={className}>
        <Flag aria-hidden />
        Start this path
      </ButtonLink>
    )
  }

  if (current === slug) {
    return (
      <span
        className={cn(
          'inline-flex h-11 items-center gap-2 rounded-full bg-lavender/15 px-5 text-[0.9375rem] font-medium text-lavender-ink',
          size === 'sm' && 'h-9 px-4 text-sm',
          className,
        )}
      >
        <Check aria-hidden className="size-4" strokeWidth={2.25} />
        Your primary path
      </span>
    )
  }

  const select = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const { user: updated } = await careersApi.selectPrimary(slug)
      setUser(updated)
      setConfirming(false)
      onChanged?.()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your primary path could not be changed.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        size={size}
        className={className}
        aria-disabled={pending || undefined}
        onClick={() => (current ? setConfirming(true) : void select())}
      >
        <Flag aria-hidden />
        {pending && !confirming ? 'Saving…' : 'Make this my path'}
      </Button>
      {error && !confirming && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Switch to ${title}?`}
        description={
          <>
            {title} will replace {currentCareer?.title ?? 'your current path'} as your primary path on your dashboard.
            Your progress on {currentCareer?.title ?? 'it'} is kept, and you can switch back at any time.
          </>
        }
      >
        {error && (
          <FormAlert tone="error" className="mb-4">
            {error}
          </FormAlert>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Keep current path
          </Button>
          <Button onClick={() => void select()} aria-disabled={pending || undefined}>
            {pending ? 'Switching…' : 'Switch path'}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
