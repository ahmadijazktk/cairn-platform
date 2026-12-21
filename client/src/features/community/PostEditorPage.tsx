import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Markdown } from '@/components/Markdown'
import { Button } from '@/components/ui/Button'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { Field, FormAlert, SelectField, Spinner, TextField } from '@/components/ui/Form'
import { controlClass } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { AttachButton, DropHint, ImageTray } from './attachments/ImageAttach'
import { ImageGallery } from './attachments/ImageGallery'
import { useAttachments } from './attachments/useAttachments'
import { communityApi } from './communityApi'
import { postTypeMeta, postTypes } from './meta'
import type { Post, PostInput, PostType } from './types'

const BODY_MAX = 10_000

function initialFrom(post: Post | null, params: URLSearchParams, careerPath: string | null): PostInput {
  if (post)
    return {
      type: post.type,
      title: post.title,
      body: post.body,
      career: post.career?.slug ?? null,
      tags: post.tags,
      repoUrl: post.repoUrl,
      liveUrl: post.liveUrl,
      projectId: post.project?.id ?? null,
      images: post.images.map((i) => i.id),
    }
  const type = params.get('type')
  return {
    type: (postTypes.includes(type as PostType) ? type : 'discussion') as PostType,
    title: '',
    body: '',
    career: params.get('career') ?? careerPath,
    tags: [],
    repoUrl: null,
    liveUrl: null,
    projectId: params.get('project'),
    images: [],
  }
}

/** New post, or editing one of your own (/posts/:id/edit). */
export function PostEditorPage() {
  const { id } = useParams()
  const existing = useQuery(id ? `post:${id}` : null, (signal) => communityApi.post(id!, signal))
  usePageTitle(id ? 'Edit post' : 'New post')
  if (!id) return <Editor post={null} />
  if (existing.status === 'error')
    return (
      <PageShell>
        <LoadError title="This post didn’t load" message={existing.error.message} onRetry={existing.retry} />
      </PageShell>
    )
  if (!existing.data)
    return (
      <PageShell>
        <p role="status" className="flex items-center gap-2 py-16 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      </PageShell>
    )
  if (!existing.data.post.isMine)
    return (
      <PageShell>
        <p className="py-16 text-center text-ink-muted">You can only edit your own posts.</p>
      </PageShell>
    )
  return <Editor post={existing.data.post} />
}

function Editor({ post }: { post: Post | null }) {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState<PostInput>(() => initialFrom(post, params, user.profile.careerPath))
  const [tagText, setTagText] = useState(form.tags.join(', '))
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const spaces = useQuery('community-spaces', (signal) => communityApi.spaces(signal))
  const projects = useQuery('community-my-projects', (signal) => communityApi.myProjects(signal))
  const showsProject = form.type === 'showcase' || form.type === 'update'
  const showsLinks = form.type === 'showcase'
  const files = useAttachments({ initial: post?.images, max: (s) => s.maxPerPost })

  const set = <K extends keyof PostInput>(key: K, value: PostInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setFieldErrors((e) => {
      const next = { ...e }
      delete next[key]
      return next
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    if (files.blocker) {
      setError(files.blocker)
      return
    }
    setPending(true)
    setError(null)
    setFieldErrors({})
    const input: PostInput = {
      ...form,
      tags: tagText.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean),
      projectId: showsProject ? form.projectId : null,
      repoUrl: showsLinks ? form.repoUrl || null : null,
      liveUrl: showsLinks ? form.liveUrl || null : null,
      images: files.ids,
    }
    try {
      const { post: saved } = post ? await communityApi.update(post.id, input) : await communityApi.create(input)
      navigate(routes.communityPost(saved.id), { replace: Boolean(post) })
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors)
        if (err.fieldErrors.images) setError(err.fieldErrors.images)
        else setError(err.message)
      } else setError('Your post didn’t save. Check your connection and try again.')
      setPending(false)
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-[46rem]">
        <Breadcrumbs items={[{ label: 'Community', to: routes.communityHub }, ...(post ? [{ label: post.title.slice(0, 40), to: routes.communityPost(post.id) }] : []), { label: post ? 'Edit' : 'New post' }]} />
        <h1 className="mt-6 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{post ? 'Edit your post' : 'Write a post'}</h1>

        <form onSubmit={submit} className="mt-8 space-y-7" noValidate>
          <fieldset>
            <legend className="text-sm font-medium text-ink">What are you posting?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {postTypes.map((t) => (
                <label key={t} className={cn('flex cursor-pointer gap-3 rounded-lg px-3.5 py-3 ring-1', form.type === t ? 'bg-lavender/10 ring-lavender-ink/45' : 'ring-line hover:ring-line-strong')}>
                  <input type="radio" name="type" value={t} checked={form.type === t} onChange={() => set('type', t)} className="mt-1 size-4 shrink-0 accent-[var(--color-ink)]" />
                  <span>
                    <span className="block text-sm font-medium text-ink">{postTypeMeta[t].label}</span>
                    <span className="block text-[0.8125rem] text-ink-muted">{postTypeMeta[t].hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <TextField
            label="Title"
            name="title"
            value={form.title}
            maxLength={150}
            onChange={(e) => set('title', e.target.value)}
            error={fieldErrors.title}
            hint={form.type === 'question' ? 'Ask the specific question, e.g. “Why does my fetch return a pending Promise?”' : undefined}
          />

          <Field label="Post" error={fieldErrors.body} labelAside={<span className="text-xs text-ink-muted tabular-nums">{form.body.length.toLocaleString()}/{BODY_MAX.toLocaleString()}</span>}>
            {(ids) => (
              <div>
                <div role="tablist" aria-label="Editor" className="mb-2 flex gap-1">
                  {(['write', 'preview'] as const).map((t) => (
                    <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('h-8 rounded-md px-3 text-sm capitalize', tab === t ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink')}>
                      {t}
                    </button>
                  ))}
                </div>
                <div className="relative" {...files.dropProps}>
                {tab === 'write' ? (
                  <textarea
                    {...ids}
                    name="body"
                    value={form.body}
                    maxLength={BODY_MAX}
                    onChange={(e) => set('body', e.target.value)}
                    onPaste={files.onPaste}
                    rows={12}
                    className={cn(controlClass, 'min-h-64 resize-y px-4 py-3 font-[inherit] leading-relaxed')}
                    placeholder={form.type === 'question' ? 'What are you trying to do? What did you try? Paste the code and the exact error in ``` code blocks.' : 'Write in plain text or Markdown.'}
                  />
                ) : (
                  <div className="min-h-64 rounded-xl bg-surface px-4 py-3 ring-1 ring-line">
                    {form.body.trim() ? <Markdown text={form.body} /> : <p className="text-sm text-ink-muted">Nothing to preview yet.</p>}
                    <ImageGallery images={files.ready} label="Image attached to the post" className="mt-4" />
                  </div>
                )}
                <DropHint files={files} />
                </div>
                <ImageTray files={files} className="mt-3" />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="text-xs text-ink-muted">Markdown: **bold**, *italic*, `code`, ```code blocks```, lists, tables and https links.{files.available && ' Paste or drop screenshots to attach them.'}</p>
                  <AttachButton files={files} />
                </div>
              </div>
            )}
          </Field>

          {showsProject && (
            <Field label={form.type === 'showcase' ? 'Project from your portfolio' : 'Attach a project'} optional={form.type === 'update'} error={fieldErrors.projectId}>
              {(ids) =>
                projects.status === 'error' ? (
                  <p className="text-sm text-ink-muted">Your projects didn’t load.</p>
                ) : !projects.data ? (
                  <p className="text-sm text-ink-muted">Loading your projects…</p>
                ) : projects.data.projects.length === 0 ? (
                  <p className="rounded-lg bg-sunken px-4 py-3 text-sm leading-relaxed text-ink-muted ring-1 ring-line">
                    Only projects marked public on your portfolio can be shared.{' '}
                    <Link to={routes.portfolio} className="font-medium text-ink underline underline-offset-2">
                      Open your portfolio
                    </Link>
                    {form.type === 'showcase' && ' or add a repository or live link below.'}
                  </p>
                ) : (
                  <select {...ids} value={form.projectId ?? ''} onChange={(e) => set('projectId', e.target.value || null)} className={cn(controlClass, 'h-12 cursor-pointer px-4')}>
                    <option value="">{form.type === 'showcase' ? 'No portfolio project (use links instead)' : 'None'}</option>
                    {projects.data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                )
              }
            </Field>
          )}

          {showsLinks && (
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Repository" optional name="repoUrl" placeholder="https://github.com/you/project" value={form.repoUrl ?? ''} onChange={(e) => set('repoUrl', e.target.value)} error={fieldErrors.repoUrl} />
              <TextField label="Live site" optional name="liveUrl" placeholder="https://…" value={form.liveUrl ?? ''} onChange={(e) => set('liveUrl', e.target.value)} error={fieldErrors.liveUrl} />
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Career space" optional name="career" value={form.career ?? ''} onChange={(e) => set('career', e.target.value || null)} error={fieldErrors.career}>
              <option value="">General (no specific path)</option>
              {spaces.data?.spaces.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.title}
                </option>
              ))}
            </SelectField>
            <TextField label="Tags" optional name="tags" placeholder="react, css, career-change" hint="Up to five, separated by commas." value={tagText} onChange={(e) => setTagText(e.target.value)} error={fieldErrors.tags} />
          </div>

          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                files.cancel()
                navigate(post ? routes.communityPost(post.id) : routes.communityHub)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" aria-disabled={pending || files.uploading || undefined}>
              {pending ? 'Saving…' : files.uploading ? 'Uploading images…' : post ? 'Save changes' : 'Publish'}
            </Button>
          </div>
        </form>
      </div>
    </PageShell>
  )
}
