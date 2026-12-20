import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Form'
import { adminApi, type ContentKind } from './adminApi'
import { AdminPage, ConfirmDialog } from './AdminParts'
import { errorText } from './editorKit'

export function EditorLoading({ title }: { title: string }) {
  return (
    <AdminPage title={title}>
      <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
        <Spinner /> Loading…
      </p>
    </AdminPage>
  )
}

/** Delete, or archive when the item comes from the content files or learners depend on it. */
export function DeleteControl({ kind, slug, noun, back }: { kind: ContentKind; slug: string; noun: string; back: string }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Delete…
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Delete this ${noun}?`}
        confirmLabel="Delete"
        pending={busy}
        error={error}
        onConfirm={async () => {
          setBusy(true)
          setError(null)
          try {
            const r = await adminApi.remove(kind, slug)
            navigate(back, { state: { notice: r.archived ? `The ${noun} was archived instead of deleted, so learners keep their history and the content files don’t bring it back.` : `The ${noun} was deleted.` } })
          } catch (err) {
            setError(errorText(err))
            setBusy(false)
          }
        }}
      >
        <p>
          If this {noun} comes from the repository’s content files, or learners have used it, it is <strong className="text-ink">archived</strong> instead: hidden from learners, with their
          progress kept. Otherwise it is deleted permanently.
        </p>
      </ConfirmDialog>
    </>
  )
}

