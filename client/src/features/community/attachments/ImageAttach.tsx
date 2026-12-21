import { AlertCircle, ImagePlus, RefreshCw, RotateCcw, X } from 'lucide-react'
import { useId, useState } from 'react'
import { cn } from '@/lib/cn'
import { Lightbox } from './ImageGallery'
import { type Attachments, type DraftImage, typeList } from './useAttachments'

/** The small image button beside an editor. Hidden when uploads aren't set up on the server. */
export function AttachButton({ files, compact }: { files: Attachments; compact?: boolean }) {
  const inputId = useId()
  if (!files.info?.available) return null
  const full = files.room === 0
  return (
    <span className="inline-flex items-center gap-1.5">
      <label
        htmlFor={inputId}
        title={full ? `Up to ${files.limit} images` : `Attach images (${typeList(files.info.types)})`}
        aria-disabled={full || undefined}
        className={cn(
          'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[0.8125rem] text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink',
          'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent',
          full && 'pointer-events-none opacity-50',
        )}
      >
        <ImagePlus aria-hidden className="size-4" />
        <span className={cn(compact && 'sr-only')}>{compact ? 'Attach images' : 'Add images'}</span>
        <input
          id={inputId}
          type="file"
          multiple
          accept={files.info.types.join(',')}
          disabled={full}
          className="sr-only"
          onChange={(e) => {
            files.add([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </label>
      {files.items.length > 0 && (
        <span className="text-xs text-ink-muted tabular-nums">
          {files.items.length}/{files.limit}
        </span>
      )}
    </span>
  )
}

function Thumb({ item, files, index, onOpen, compact }: { item: DraftImage; files: Attachments; index: number; onOpen: () => void; compact?: boolean }) {
  const replaceId = useId()
  const src = item.image?.thumbUrl ?? item.localUrl
  const label = item.name || `Image ${index + 1}`
  return (
    <li className={cn('group relative shrink-0 overflow-hidden rounded-lg bg-sunken ring-1', item.status === 'failed' ? 'ring-danger/60' : 'ring-line', compact ? 'size-16' : 'size-20 sm:size-24')}>
      {src && (
        <button type="button" onClick={onOpen} disabled={item.status !== 'ready'} aria-label={`Preview ${label}`} className="block size-full focus-visible:outline-none">
          <img src={src} alt="" className={cn('size-full object-cover', item.status !== 'ready' && 'opacity-60')} />
        </button>
      )}
      {item.status === 'uploading' && (
        <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5" role="progressbar" aria-label={`Uploading ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)}>
          <div className="h-1 overflow-hidden rounded-full bg-[#142641]/25">
            <div className="h-full rounded-full bg-[#9B80C8] transition-[width] duration-200" style={{ width: `${Math.max(6, item.progress * 100)}%` }} />
          </div>
        </div>
      )}
      {item.status === 'failed' && (
        <button type="button" onClick={() => files.retry(item.key)} title={item.error ?? undefined} aria-label={`Retry ${label}: ${item.error ?? 'upload failed'}`} className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-danger/10 text-[0.6875rem] font-medium text-danger">
          {item.file ? <RotateCcw aria-hidden className="size-4" /> : <AlertCircle aria-hidden className="size-4" />}
          {item.file ? 'Retry' : 'Failed'}
        </button>
      )}
      <div className="absolute top-1 right-1 flex gap-1">
        {item.status !== 'uploading' && (
          <label htmlFor={replaceId} title="Replace" className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-[#142641]/80 text-[#FAF8F1] hover:bg-[#142641] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
            <RefreshCw aria-hidden className="size-3" />
            <span className="sr-only">Replace {label}</span>
            <input
              id={replaceId}
              type="file"
              accept={files.info?.types.join(',')}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) files.replace(item.key, file)
              }}
            />
          </label>
        )}
        <button type="button" onClick={() => files.remove(item.key)} aria-label={`Remove ${label}`} title="Remove" className="flex size-6 items-center justify-center rounded-full bg-[#142641]/80 text-[#FAF8F1] hover:bg-[#142641] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none">
          <X aria-hidden className="size-3.5" />
        </button>
      </div>
    </li>
  )
}

/** The images chosen for a post or reply: previews with progress, retry, replace and remove. */
export function ImageTray({ files, compact, className }: { files: Attachments; compact?: boolean; className?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (files.items.length === 0 && !files.problem) return null
  const uploadingCount = files.items.filter((i) => i.status === 'uploading').length
  return (
    <div className={className}>
      {files.items.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Attached images">
          {files.items.map((item, i) => (
            <Thumb key={item.key} item={item} files={files} index={i} compact={compact} onOpen={() => setOpen(files.ready.findIndex((r) => r.id === item.image?.id))} />
          ))}
        </ul>
      )}
      <p role="status" className="sr-only">
        {uploadingCount > 0 ? `Uploading ${uploadingCount} image${uploadingCount === 1 ? '' : 's'}` : ''}
      </p>
      {files.problem && (
        <p role="alert" className="mt-2 text-[0.8125rem] text-danger">
          {files.problem}
        </p>
      )}
      <Lightbox images={files.ready} index={open !== null && open >= 0 ? open : null} onIndex={setOpen} label="Image preview" />
    </div>
  )
}

/** Shown over an editor while files are dragged onto it. */
export function DropHint({ files }: { files: Attachments }) {
  if (!files.dragging) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-[#FAF8F1]/90 text-sm font-medium text-ink ring-2 ring-[#9B80C8] ring-inset">
      {files.available ? (files.room > 0 ? 'Drop images to attach' : `Up to ${files.limit} images`) : 'Image uploads aren’t available'}
    </div>
  )
}
