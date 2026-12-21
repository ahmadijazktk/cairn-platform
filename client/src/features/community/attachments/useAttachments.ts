import { type ClipboardEvent, type DragEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api'
import { useQuery } from '@/lib/useQuery'
import { communityApi } from '../communityApi'
import type { Attachment, ImageStatus } from '../types'

/** One image in an editor: uploading, stored, or failed. */
export interface DraftImage {
  key: string
  status: 'uploading' | 'ready' | 'failed'
  /** 0 to 1 while uploading. */
  progress: number
  /** The stored image, once the upload finished. */
  image: Attachment | null
  /** A preview of the chosen file while it uploads; replaced by the stored copy. */
  localUrl: string | null
  name: string
  error: string | null
  /** Uploaded in this editor (not yet part of a saved post or reply), so removing it deletes it. */
  fresh: boolean
  file: File | null
}

let statusRequest: Promise<ImageStatus> | null = null
/** Whether uploads are set up on the server, asked once per page load. */
function loadStatus(signal: AbortSignal) {
  statusRequest ??= communityApi.imageStatus().catch((error: unknown) => {
    statusRequest = null
    throw error
  })
  return new Promise<ImageStatus>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    statusRequest!.then(resolve, reject)
  })
}

const TYPE_LABEL: Record<string, string> = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/gif': 'GIF' }
export const typeList = (types: string[]) => types.map((t) => TYPE_LABEL[t] ?? t).join(', ')
const megabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`

const fromAttachment = (image: Attachment): DraftImage => ({ key: image.id, status: 'ready', progress: 1, image, localUrl: null, name: image.name, error: null, fresh: false, file: null })

let counter = 0
const newKey = () => `draft-${Date.now().toString(36)}-${(counter++).toString(36)}`

/** Pasted screenshots arrive as "image.png"; give them a name worth keeping. */
function named(file: File) {
  if (file.name && file.name !== 'image.png' && file.name !== 'image.jpg') return file
  const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
  return new File([file], `screenshot-${stamp}.${ext}`, { type: file.type })
}

/**
 * Images for a post or reply editor. Each file is checked here for type and
 * size for a quick answer, uploaded straight away with progress, and checked
 * again by the server, which reads the file itself. The editor sends only the
 * ids of stored images when it is saved.
 */
export function useAttachments({ initial = [], max }: { initial?: Attachment[]; max: (s: ImageStatus) => number }) {
  const status = useQuery('community-image-status', loadStatus)
  const [items, setItems] = useState<DraftImage[]>(() => initial.map(fromAttachment))
  const [problem, setProblem] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const uploads = useRef(new Map<string, AbortController>())
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  })

  // Leaving the editor: stop uploads and free the local previews.
  useEffect(() => {
    const running = uploads.current
    return () => {
      for (const c of running.values()) c.abort()
      for (const item of itemsRef.current) if (item.localUrl) URL.revokeObjectURL(item.localUrl)
    }
  }, [])

  const info = status.data
  const available = Boolean(info?.available)
  const limit = info ? max(info) : 0

  const patch = useCallback((key: string, change: Partial<DraftImage>) => setItems((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item))), [])

  const send = useCallback(
    async (key: string, file: File) => {
      const controller = new AbortController()
      uploads.current.set(key, controller)
      try {
        const { image } = await communityApi.uploadImage(file, (progress) => patch(key, { progress }), controller.signal)
        setItems((list) =>
          list.map((item) => {
            if (item.key !== key) return item
            if (item.localUrl) URL.revokeObjectURL(item.localUrl)
            return { ...item, status: 'ready', progress: 1, image, localUrl: null, error: null, fresh: true, file: null }
          }),
        )
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        patch(key, { status: 'failed', error: error instanceof ApiError ? error.message : 'This image didn’t upload.' })
      } finally {
        uploads.current.delete(key)
      }
    },
    [patch],
  )

  /** Checks files before uploading; returns those worth sending and explains the rest. */
  const vet = useCallback(
    (files: File[], room: number) => {
      if (!info) return []
      if (!info.available) {
        setProblem('Image uploads aren’t available on CAIRN right now.')
        return []
      }
      const notes: string[] = []
      const ok = files.filter((file) => {
        if (!info.types.includes(file.type)) return notes.push(`${file.name || 'That file'} isn’t a supported image. Use ${typeList(info.types)}.`), false
        if (file.size > info.maxBytes) return notes.push(`${file.name || 'That image'} is larger than ${megabytes(info.maxBytes)}.`), false
        return true
      })
      if (ok.length > room) notes.push(room === 0 ? `You can attach up to ${limit} images.` : `Only ${room} more image${room === 1 ? '' : 's'} fit; the rest were left out.`)
      setProblem(notes[0] ?? null)
      return ok.slice(0, room).map(named)
    },
    [info, limit],
  )

  const add = useCallback(
    (files: File[]) => {
      const accepted = vet(files, limit - itemsRef.current.length)
      const fresh = accepted.map<DraftImage>((file) => ({ key: newKey(), status: 'uploading', progress: 0, image: null, localUrl: URL.createObjectURL(file), name: file.name, error: null, fresh: true, file }))
      if (fresh.length === 0) return
      setItems((list) => [...list, ...fresh])
      for (const item of fresh) void send(item.key, item.file!)
    },
    [vet, limit, send],
  )

  /** Deletes a stored upload that was never published. Failure is harmless: the server clears it within a day. */
  const discard = (item: DraftImage) => {
    uploads.current.get(item.key)?.abort()
    if (item.localUrl) URL.revokeObjectURL(item.localUrl)
    if (item.fresh && item.image) void communityApi.discardImage(item.image.id).catch(() => undefined)
  }

  const remove = (key: string) => {
    const item = items.find((i) => i.key === key)
    if (!item) return
    discard(item)
    setItems((list) => list.filter((i) => i.key !== key))
    setProblem(null)
  }

  const replace = (key: string, file: File) => {
    const item = items.find((i) => i.key === key)
    if (!item) return
    const [checked] = vet([file], 1)
    if (!checked) return
    discard(item)
    const next: DraftImage = { key: newKey(), status: 'uploading', progress: 0, image: null, localUrl: URL.createObjectURL(checked), name: checked.name, error: null, fresh: true, file: checked }
    setItems((list) => list.map((i) => (i.key === key ? next : i)))
    void send(next.key, checked)
  }

  const retry = (key: string) => {
    const item = items.find((i) => i.key === key)
    if (!item?.file) return
    patch(key, { status: 'uploading', progress: 0, error: null })
    void send(key, item.file)
  }

  /** Clears the editor after saving: the images now belong to the post or reply. */
  const reset = (next: Attachment[] = []) => {
    for (const item of items) if (item.localUrl) URL.revokeObjectURL(item.localUrl)
    setItems(next.map(fromAttachment))
    setProblem(null)
  }

  /** Cancelling: delete what was uploaded here and go back to the saved images. */
  const cancel = () => {
    for (const item of items) discard(item)
    reset(initial)
  }

  const onPaste = (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files].filter((f) => f.type.startsWith('image/'))
    // Copying from a spreadsheet or web page can carry both text and a picture of it: keep the text.
    if (files.length === 0 || event.clipboardData.getData('text/plain')) return
    event.preventDefault()
    add(files)
  }

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const dropProps = {
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = available ? 'copy' : 'none'
      if (!dragging) setDragging(true)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setDragging(false)
      add([...event.dataTransfer.files])
    },
  }

  const uploading = items.some((i) => i.status === 'uploading')
  const failed = items.some((i) => i.status === 'failed')
  return {
    items,
    ids: items.flatMap((i) => (i.status === 'ready' && i.image ? [i.image.id] : [])),
    ready: items.flatMap((i) => (i.status === 'ready' && i.image ? [i.image] : [])),
    info,
    available,
    limit,
    room: Math.max(0, limit - items.length),
    uploading,
    /** Why the editor can't be saved yet, if it can't. */
    blocker: uploading ? 'Wait for your images to finish uploading.' : failed ? 'Remove or retry the images that didn’t upload.' : null,
    problem,
    dragging,
    add,
    remove,
    replace,
    retry,
    reset,
    cancel,
    onPaste,
    dropProps,
  }
}

export type Attachments = ReturnType<typeof useAttachments>
