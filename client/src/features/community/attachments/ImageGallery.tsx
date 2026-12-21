import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import type { Attachment } from '../types'

/** The size of a resized copy: the host fits images inside a square of `box` pixels and never enlarges them. */
function fitted(image: Attachment, box: number) {
  const scale = Math.min(1, box / Math.max(image.width || 1, image.height || 1))
  return { width: Math.max(1, Math.round((image.width || box) * scale)), height: Math.max(1, Math.round((image.height || box) * scale)) }
}
const srcSet = (image: Attachment) => `${image.thumbUrl} ${fitted(image, 720).width}w, ${image.url} ${fitted(image, 1600).width}w`

interface GalleryProps {
  images: Attachment[]
  /** Smaller tiles, for replies and the feed. */
  size?: 'post' | 'reply' | 'feed'
  /** Describes the images for screen readers, e.g. "Image attached to the post". */
  label: string
  className?: string
}

/**
 * Attached images shown at their own proportions. One image shows large;
 * several show as a grid of tiles. Any image opens the viewer.
 */
export function ImageGallery({ images, size = 'post', label, className }: GalleryProps) {
  const [open, setOpen] = useState<number | null>(null)
  if (images.length === 0) return null
  const alt = (i: number) => (images.length === 1 ? label : `${label}, ${i + 1} of ${images.length}`)
  const single = images.length === 1 && size !== 'feed'

  return (
    <div className={className}>
      {single ? (
        <button type="button" onClick={() => setOpen(0)} className="group block max-w-full overflow-hidden rounded-xl bg-sunken ring-1 ring-line focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none" aria-label={`${alt(0)}. Open larger`}>
          <img
            src={images[0]!.thumbUrl}
            srcSet={srcSet(images[0]!)}
            sizes={size === 'post' ? '(min-width: 768px) 46rem, 100vw' : '(min-width: 768px) 28rem, 90vw'}
            width={fitted(images[0]!, 1600).width}
            height={fitted(images[0]!, 1600).height}
            alt=""
            loading="lazy"
            decoding="async"
            className={cn('block h-auto w-auto max-w-full object-contain transition-opacity group-hover:opacity-95', size === 'post' ? 'max-h-[min(70vh,34rem)]' : 'max-h-72')}
          />
        </button>
      ) : (
        <ul className={cn('grid gap-2', size === 'post' ? (images.length === 2 || images.length === 4 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3') : size === 'reply' ? 'max-w-md grid-cols-3' : 'max-w-sm grid-cols-4')}>
          {images.map((image, i) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`${alt(i)}. Open larger`}
                className={cn('relative block w-full overflow-hidden bg-sunken ring-1 ring-line focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none', size === 'feed' ? 'aspect-square rounded-md' : 'aspect-[4/3] rounded-lg')}
              >
                <img src={image.thumbUrl} width={fitted(image, 720).width} height={fitted(image, 720).height} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Lightbox images={images} index={open} onIndex={setOpen} label={label} />
    </div>
  )
}

interface LightboxProps {
  images: Attachment[]
  index: number | null
  onIndex: (index: number | null) => void
  label: string
}

/**
 * The image viewer: a full-screen native <dialog> (focus stays inside, Escape
 * closes, focus returns to the image that opened it). Arrow keys, the side
 * buttons or a swipe move between images.
 */
export function Lightbox({ images, index, onIndex, label }: LightboxProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const swipe = useRef<number | null>(null)
  const open = index !== null && images[index] !== undefined
  const many = images.length > 1

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const go = (step: number) => {
    if (index === null || !many) return
    onIndex((index + step + images.length) % images.length)
  }
  const image = open ? images[index] : null

  return (
    <dialog
      ref={ref}
      aria-label={image ? `${label}${many ? `, ${index! + 1} of ${images.length}` : ''}` : label}
      onClose={() => onIndex(null)}
      onCancel={(e) => {
        e.preventDefault()
        onIndex(null)
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#142641] p-0 text-[#FAF8F1] backdrop:bg-transparent"
    >
      {image && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <p className="min-w-0 truncate text-sm text-[#FAF8F1]/80">
              {many && <span className="mr-3 font-medium text-[#FAF8F1] tabular-nums">{index! + 1} / {images.length}</span>}
              {image.name}
            </p>
            <button type="button" onClick={() => onIndex(null)} aria-label="Close viewer" autoFocus className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#FAF8F1] hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9B80C8] focus-visible:outline-none">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-16"
            onClick={(e) => {
              if (e.target === e.currentTarget) onIndex(null)
            }}
            onPointerDown={(e) => {
              swipe.current = e.clientX
            }}
            onPointerUp={(e) => {
              if (swipe.current === null) return
              const dx = e.clientX - swipe.current
              swipe.current = null
              if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
            }}
          >
            <img key={image.id} src={image.url} width={fitted(image, 1600).width} height={fitted(image, 1600).height} alt={image.name} className="block h-auto max-h-full w-auto max-w-full touch-pan-y object-contain select-none" draggable={false} />
            {many && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="absolute top-1/2 left-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#142641]/85 text-[#FAF8F1] shadow-[0_0_0_1px_rgba(250,248,241,0.25)] hover:bg-[#142641] focus-visible:ring-2 focus-visible:ring-[#9B80C8] focus-visible:outline-none sm:left-4">
                  <ChevronLeft aria-hidden className="size-6" />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Next image" className="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#142641]/85 text-[#FAF8F1] shadow-[0_0_0_1px_rgba(250,248,241,0.25)] hover:bg-[#142641] focus-visible:ring-2 focus-visible:ring-[#9B80C8] focus-visible:outline-none sm:right-4">
                  <ChevronRight aria-hidden className="size-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
