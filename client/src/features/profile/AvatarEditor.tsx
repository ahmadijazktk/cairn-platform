import { ImageUp, Trash2 } from 'lucide-react'
import { type ChangeEvent, useId, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { useAuth, useCurrentUser } from '@/features/auth/authContext'
import type { UserResponse } from '@/features/auth/types'
import { api } from '@/lib/api'
import { useFormAction } from '@/lib/useFormAction'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 2 * 1024 * 1024

/** Uploads or removes the profile picture straight away, separate from the rest of the form. */
export function AvatarEditor() {
  const user = useCurrentUser()
  const { setUser } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const { pending, formError, fieldErrors, run, setFormError } = useFormAction()
  const [done, setDone] = useState<string | null>(null)
  const [action, setAction] = useState<'upload' | 'remove'>('upload')

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setDone(null)

    if (!ACCEPTED_TYPES.includes(file.type)) return setFormError('Use a JPG, PNG or WebP image.')
    if (file.size > MAX_BYTES) return setFormError('Choose an image smaller than 2 MB.')

    const body = new FormData()
    body.append('avatar', file)
    setAction('upload')
    const result = await run(() => api<UserResponse>('/profile/me/avatar', { method: 'PUT', body }))
    if (result) {
      setUser(result.user)
      setDone('Your new photo is saved.')
    }
  }

  const onRemove = async () => {
    setDone(null)
    setAction('remove')
    const result = await run(() => api<UserResponse>('/profile/me/avatar', { method: 'DELETE' }))
    if (result) {
      setUser(result.user)
      setDone('Your photo has been removed.')
    }
  }

  const error = formError ?? fieldErrors.avatar
  const hasPhoto = Boolean(user.profile.avatarUrl)

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar name={user.profile.fullName} url={user.profile.avatarUrl} size="lg" />
        <div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept={ACCEPTED_TYPES.join(',')}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={onFile}
            />
            <Button variant="secondary" size="sm" onClick={() => !pending && inputRef.current?.click()} aria-disabled={pending || undefined}>
              {pending && action === 'upload' ? <Spinner /> : <ImageUp aria-hidden />}
              {hasPhoto ? 'Change photo' : 'Upload photo'}
            </Button>
            {hasPhoto && (
              <Button variant="ghost" size="sm" onClick={onRemove} aria-disabled={pending || undefined}>
                {pending && action === 'remove' ? <Spinner /> : <Trash2 aria-hidden />}
                Remove
              </Button>
            )}
          </div>
          <p className="mt-3 text-[0.8125rem] text-ink-muted">JPG, PNG or WebP, up to 2 MB. A square image works best.</p>
        </div>
      </div>
      {error && <FormAlert tone="error" title={error} className="mt-5" />}
      {done && <FormAlert tone="success" title={done} className="mt-5" />}
    </div>
  )
}
