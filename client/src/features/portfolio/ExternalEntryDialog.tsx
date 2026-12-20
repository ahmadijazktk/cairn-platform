import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, SubmitButton, TextAreaField, TextField } from '@/components/ui/Form'
import { parseList } from '@/features/projects/projectMeta'
import { ScreenshotField } from '@/features/projects/ScreenshotField'
import type { ProjectImage } from '@/features/projects/types'
import { useFormAction } from '@/lib/useFormAction'
import { portfolioApi } from './portfolioApi'
import type { PortfolioEntry } from './types'

interface ExternalEntryDialogProps {
  open: boolean
  /** The entry being edited; null to add a new one. */
  entry: PortfolioEntry | null
  onClose: () => void
  onSaved: (entry: PortfolioEntry) => void
}

/** Adds or edits a project built outside CAIRN. */
export function ExternalEntryDialog({ open, entry, onClose, onSaved }: ExternalEntryDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={entry ? 'Edit project' : 'Add a project from elsewhere'} size="lg">
      {open && <ExternalEntryForm key={entry?.id ?? 'new'} entry={entry} onCancel={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}

function ExternalEntryForm({ entry, onCancel, onSaved }: { entry: PortfolioEntry | null; onCancel: () => void; onSaved: (entry: PortfolioEntry) => void }) {
  const [title, setTitle] = useState(entry?.title ?? '')
  const [description, setDescription] = useState(entry?.description ?? '')
  const [repoUrl, setRepoUrl] = useState(entry?.repoUrl ?? '')
  const [liveUrl, setLiveUrl] = useState(entry?.liveUrl ?? '')
  const [technologies, setTechnologies] = useState((entry?.technologies ?? []).join(', '))
  const [images, setImages] = useState<ProjectImage[]>(entry?.images ?? [])
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const errors: Record<string, string> = {}
    if (title.trim().length < 3) errors.title = 'The title needs at least 3 characters.'
    if (description.trim().length < 30) errors.description = 'The description needs at least 30 characters.'
    if (!repoUrl.trim() && !liveUrl.trim()) errors.repoUrl = 'Add a repository link, a live link or both.'
    if (!check(errors)) return
    const input = {
      title: title.trim(),
      description: description.trim(),
      repoUrl: repoUrl.trim(),
      liveUrl: liveUrl.trim(),
      technologies: parseList(technologies),
      images: images.map((img) => img.id),
    }
    const result = await run(() => (entry ? portfolioApi.update(entry.id, input) : portfolioApi.addExternal(input)))
    if (result) onSaved(result.entry)
  }

  const edit = (name: string, setter: (value: string) => void) => (value: string) => {
    setter(value)
    clearFieldError(name)
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-6 space-y-5">
      <TextField label="Title" name="title" value={title} maxLength={120} onChange={(e) => edit('title', setTitle)(e.target.value)} error={fieldErrors.title} />
      <TextAreaField
        label="Description"
        name="description"
        maxLength={2000}
        value={description}
        onChange={(e) => edit('description', setDescription)(e.target.value)}
        error={fieldErrors.description}
        placeholder="What it does, who it is for, and your part in it."
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Repository"
          name="repoUrl"
          type="url"
          optional
          placeholder="https://github.com/you/project"
          value={repoUrl}
          onChange={(e) => edit('repoUrl', setRepoUrl)(e.target.value)}
          error={fieldErrors.repoUrl}
        />
        <TextField
          label="Live version"
          name="liveUrl"
          type="url"
          optional
          placeholder="https://…"
          value={liveUrl}
          onChange={(e) => edit('liveUrl', setLiveUrl)(e.target.value)}
          error={fieldErrors.liveUrl}
        />
      </div>
      <TextField label="Technologies" name="technologies" value={technologies} onChange={(e) => edit('technologies', setTechnologies)(e.target.value)} hint="Separate with commas." />
      <ScreenshotField images={images} onChange={setImages} error={fieldErrors.images} />
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <p className="text-xs text-ink-muted">Links are checked for format only. New projects start private.</p>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          {entry ? 'Save changes' : 'Add project'}
        </SubmitButton>
      </div>
    </form>
  )
}
