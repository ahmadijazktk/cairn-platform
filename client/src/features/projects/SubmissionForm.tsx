import { type FormEvent, useState } from 'react'
import { FormAlert, SubmitButton, TextAreaField, TextField } from '@/components/ui/Form'
import { useFormAction } from '@/lib/useFormAction'
import { parseList } from './projectMeta'
import { projectsApi } from './projectsApi'
import { ScreenshotField } from './ScreenshotField'
import type { ProjectImage, Submission } from './types'

interface SubmissionFormProps {
  slug: string
  existing: Submission | null
  /** Suggested technologies for a first submission: the project's own stack. */
  suggestedTechnologies: string[]
  onSaved: (submission: Submission) => void
}

/**
 * The learner's write-up of their work. Links are checked for shape only (https,
 * a real repository path, no private addresses); CAIRN never claims to have
 * opened or reviewed them.
 */
export function SubmissionForm({ slug, existing, suggestedTechnologies, onSaved }: SubmissionFormProps) {
  const [repoUrl, setRepoUrl] = useState(existing?.repoUrl ?? '')
  const [liveUrl, setLiveUrl] = useState(existing?.liveUrl ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [technologies, setTechnologies] = useState((existing?.technologies ?? suggestedTechnologies).join(', '))
  const [images, setImages] = useState<ProjectImage[]>(existing?.images ?? [])
  const [learned, setLearned] = useState(existing?.learned ?? '')
  const [challenges, setChallenges] = useState(existing?.challenges ?? '')
  const [saved, setSaved] = useState(false)
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaved(false)
    const errors: Record<string, string> = {}
    if (!repoUrl.trim() && !liveUrl.trim()) errors.repoUrl = 'Add a repository link, a live link or both.'
    if (description.trim().length < 30) errors.description = 'The description needs at least 30 characters.'
    if (learned.trim().length < 20) errors.learned = 'What you learned needs at least 20 characters.'
    if (!check(errors)) return
    const result = await run(() =>
      projectsApi.saveSubmission(slug, {
        repoUrl: repoUrl.trim(),
        liveUrl: liveUrl.trim(),
        description: description.trim(),
        technologies: parseList(technologies),
        images: images.map((img) => img.id),
        learned: learned.trim(),
        challenges: challenges.trim(),
      }),
    )
    if (result) {
      setSaved(true)
      onSaved(result.submission)
    }
  }

  const edit = (name: string, setter: (value: string) => void) => (value: string) => {
    setter(value)
    setSaved(false)
    clearFieldError(name)
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          label="Repository"
          name="repoUrl"
          type="url"
          inputMode="url"
          placeholder="https://github.com/you/project"
          optional
          value={repoUrl}
          onChange={(e) => edit('repoUrl', setRepoUrl)(e.target.value)}
          error={fieldErrors.repoUrl}
          hint="GitHub, GitLab, Bitbucket or Codeberg."
        />
        <TextField
          label="Live version"
          name="liveUrl"
          type="url"
          inputMode="url"
          placeholder="https://your-project.example.dev"
          optional
          value={liveUrl}
          onChange={(e) => edit('liveUrl', setLiveUrl)(e.target.value)}
          error={fieldErrors.liveUrl}
          hint="A public https address."
        />
      </div>
      <TextAreaField
        label="What you built"
        name="description"
        maxLength={2000}
        value={description}
        onChange={(e) => edit('description', setDescription)(e.target.value)}
        error={fieldErrors.description}
        placeholder="What it does, who it is for, and the parts you are proudest of."
      />
      <TextField
        label="Technologies"
        name="technologies"
        value={technologies}
        onChange={(e) => edit('technologies', setTechnologies)(e.target.value)}
        error={fieldErrors.technologies}
        hint="Separate with commas. Up to 20."
      />
      <ScreenshotField images={images} onChange={(next) => (setImages(next), setSaved(false))} error={fieldErrors.images} />
      <TextAreaField
        label="What you learned"
        name="learned"
        maxLength={2000}
        value={learned}
        onChange={(e) => edit('learned', setLearned)(e.target.value)}
        error={fieldErrors.learned}
      />
      <TextAreaField
        label="Challenges along the way"
        name="challenges"
        optional
        maxLength={2000}
        value={challenges}
        onChange={(e) => edit('challenges', setChallenges)(e.target.value)}
        error={fieldErrors.challenges}
      />
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      {saved && (
        <FormAlert tone="success" title="Submission saved">
          You can keep editing it at any time. To show it to others, add it to your portfolio.
        </FormAlert>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-ink-muted sm:max-w-[28rem]">
          CAIRN checks that links are well-formed, not that they work or what they contain. Nobody reviews submissions;
          they are your own record of the work.
        </p>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          {existing ? 'Update submission' : 'Save submission'}
        </SubmitButton>
      </div>
    </form>
  )
}
