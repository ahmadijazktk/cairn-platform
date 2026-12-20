import { ImagePlus, X } from 'lucide-react'
import { type ChangeEvent, useId, useState } from 'react'
import { Spinner } from '@/components/ui/Form'
import { ApiError, assetUrl } from '@/lib/api'
import { cn } from '@/lib/cn'
import { projectsApi } from './projectsApi'
import type { ProjectImage } from './types'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 3 * 1024 * 1024
export const MAX_SCREENSHOTS = 6

interface ScreenshotFieldProps {
  images: ProjectImage[]
  onChange: (images: ProjectImage[]) => void
  error?: string
}

/**
 * Screenshots for a project. Each file is checked here for type and size, then
 * again on the server, which reads the file itself rather than trusting its name.
 */
export function ScreenshotField({ images, onChange, error }: ScreenshotFieldProps) {
  const inputId = useId()
  const [uploading, setUploading] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const room = MAX_SCREENSHOTS - images.length

  async function onFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    setProblem(null)
    if (files.length === 0) return
    if (files.length > room) setProblem(`You can add ${room} more screenshot${room === 1 ? '' : 's'}; the rest were skipped.`)
    const accepted = files.slice(0, room).filter((file) => {
      if (!ACCEPTED.includes(file.type)) return setProblem('Use JPG, PNG or WebP images.'), false
      if (file.size > MAX_BYTES) return setProblem('Each screenshot must be smaller than 3 MB.'), false
      return true
    })
    let next = images
    for (const file of accepted) {
      setUploading((n) => n + 1)
      try {
        const { image } = await projectsApi.uploadImage(file)
        next = [...next, image]
        onChange(next)
      } catch (err) {
        setProblem(err instanceof ApiError ? err.message : 'That screenshot didn’t upload. Please try again.')
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const message = problem ?? error
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-ink">
          Screenshots <span className="font-normal text-ink-muted">(optional)</span>
        </span>
        <span className="text-xs text-ink-muted tabular-nums">
          {images.length}/{MAX_SCREENSHOTS}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((image, i) => (
          <li key={image.id} className="relative aspect-[16/10] overflow-hidden rounded-lg bg-sunken ring-1 ring-line">
            <img src={assetUrl(image.url)} alt={`Screenshot ${i + 1}`} className="size-full object-cover" loading="lazy" />
            <button
              type="button"
              onClick={() => onChange(images.filter((img) => img.id !== image.id))}
              aria-label={`Remove screenshot ${i + 1}`}
              className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/80 text-canvas hover:bg-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
        {room > 0 && (
          <li>
            <label
              htmlFor={inputId}
              className={cn(
                'flex aspect-[16/10] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong text-sm text-ink-muted transition-colors hover:border-ink-muted hover:text-ink',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent',
              )}
            >
              {uploading > 0 ? <Spinner /> : <ImagePlus aria-hidden className="size-5" />}
              {uploading > 0 ? 'Uploading…' : 'Add screenshots'}
              <input id={inputId} type="file" accept={ACCEPTED.join(',')} multiple className="sr-only" onChange={(e) => void onFiles(e)} />
            </label>
          </li>
        )}
      </ul>
      {message ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {message}
        </p>
      ) : (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">JPG, PNG or WebP, up to 3 MB each. Screenshots stay private unless you show this project on a public portfolio.</p>
      )}
    </div>
  )
}
