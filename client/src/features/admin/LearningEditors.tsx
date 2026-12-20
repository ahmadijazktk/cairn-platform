import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert, SelectField, TextAreaField, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { timeAgo } from '@/features/community/meta'
import { difficulties, difficultyLabels, languageLabels, languages, pricingLabels, pricings, resourceTypes, typeLabels } from '@/features/resources/types'
import { usePageTitle } from '@/lib/usePageTitle'
import { adminApi } from './adminApi'
import { adminRoutes } from './access'
import { AdminPage, EditorSection, LinesField, ListEditor, MiniField, OwnerPill, Pill } from './AdminParts'
import { cleanLines } from './adminFormat'
import { DeleteControl, EditorLoading as Loading } from './EditorControls'
import { errorText, KEY_HINT, nullable, parseTopicLines, topicLines, useEditable } from './editorKit'
import type { AdminCourse, AdminResource, ModuleEdit, PublicationStatus } from './types'

const categories = ['web-development', 'programming', 'mobile', 'design', 'data-ai', 'security', 'cloud-devops', 'testing', 'game-development', 'career-prep']

/* ------------------------------------------------------------ Resources */

type ResourceForm = Omit<AdminResource, 'status' | 'managedBy' | 'verification' | 'updatedAt' | 'careers' | 'topics' | 'imageUrl' | 'duration'> & {
  imageUrl: string
  duration: string
  topics: string[]
  status: PublicationStatus
}

const emptyResource = (): ResourceForm => ({
  slug: '',
  title: '',
  description: '',
  url: '',
  imageUrl: '',
  provider: '',
  type: 'documentation',
  category: 'web-development',
  difficulty: 'beginner',
  pricing: 'free',
  language: 'en',
  duration: '',
  technologies: [],
  topics: [],
  status: 'draft',
})

function ResourceEditor({ initial }: { initial: AdminResource | null }) {
  const navigate = useNavigate()
  const [r, setR] = useState<ResourceForm>(() =>
    initial ? { ...initial, imageUrl: initial.imageUrl ?? '', duration: initial.duration ?? '', topics: topicLines(initial.topics), status: initial.status } : emptyResource(),
  )
  const [current, setCurrent] = useState(initial)
  const [pending, setPending] = useState(false)
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)
  const set = <K extends keyof ResourceForm>(k: K, v: ResourceForm[K]) => setR((p) => ({ ...p, [k]: v }))
  const isNew = !current

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    const body = {
      title: r.title,
      description: r.description,
      url: r.url.trim(),
      imageUrl: nullable(r.imageUrl),
      provider: r.provider,
      type: r.type,
      category: r.category,
      difficulty: r.difficulty,
      pricing: r.pricing,
      language: r.language,
      duration: nullable(r.duration),
      technologies: cleanLines(r.technologies),
      topics: parseTopicLines(r.topics),
    }
    try {
      if (isNew) {
        const { resource } = await adminApi.createResource({ ...body, slug: r.slug.trim(), status: r.status })
        navigate(adminRoutes.resource(resource.slug), { replace: true })
      } else {
        const { resource } = await adminApi.updateResource(current.slug, body)
        setCurrent(resource)
        setMessage({ tone: 'success', text: resource.verification.checkedAt ? 'Saved.' : 'Saved. The link changed, so its check was reset. Check it again below.' })
      }
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  async function verify() {
    if (!current) return
    setChecking(true)
    try {
      const { verification } = await adminApi.verifyResource(current.slug)
      setCurrent({ ...current, verification })
      setMessage({ tone: verification.status === 'ok' ? 'success' : 'info', text: `Link check: ${verification.status}${verification.httpStatus ? ` (HTTP ${verification.httpStatus})` : ''}${verification.note ? `. ${verification.note}` : ''}` })
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setChecking(false)
    }
  }

  return (
    <AdminPage
      title={isNew ? 'New resource' : current.title}
      description={
        current ? (
          <span className="flex flex-wrap items-center gap-2">
            <Pill value={current.status} /> <OwnerPill managedBy={current.managedBy} />
            <span>Link: {current.verification.checkedAt ? `${current.verification.status}, checked ${timeAgo(current.verification.checkedAt)}` : 'never checked'}</span>
          </span>
        ) : (
          'Only add resources you have opened and reviewed yourself. New resources start as drafts.'
        )
      }
      actions={
        current && (
          <>
            <Button variant="secondary" size="sm" aria-disabled={checking || undefined} onClick={() => void verify()}>
              {checking ? 'Checking…' : 'Check link now'}
            </Button>
            <DeleteControl kind="resources" slug={current.slug} noun="resource" back={adminRoutes.contentTab('resources')} />
          </>
        )
      }
    >
      <Breadcrumbs items={[{ label: 'Content', to: adminRoutes.contentTab('resources') }, { label: isNew ? 'New resource' : current.title }]} className="-mt-4 mb-6" />
      <form onSubmit={save}>
        <EditorSection title="Resource">
          {isNew && <TextField label="Slug" hint={KEY_HINT} value={r.slug} onChange={(e) => set('slug', e.target.value)} />}
          <TextField label="Title" value={r.title} maxLength={160} onChange={(e) => set('title', e.target.value)} />
          <TextAreaField label="Description" maxLength={600} rows={3} value={r.description} onChange={(e) => set('description', e.target.value)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Link" type="url" placeholder="https://" value={r.url} onChange={(e) => set('url', e.target.value)} />
            <TextField label="Provider" value={r.provider} onChange={(e) => set('provider', e.target.value)} />
            <TextField label="Image link" type="url" optional value={r.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} />
            <TextField label="Duration" optional placeholder="e.g. 3 hours" value={r.duration} onChange={(e) => set('duration', e.target.value)} />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField label="Type" value={r.type} onChange={(e) => set('type', e.target.value)}>
              {resourceTypes.map((t) => (
                <option key={t} value={t}>
                  {typeLabels[t]}
                </option>
              ))}
            </SelectField>
            <SelectField label="Category" value={r.category} onChange={(e) => set('category', e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/-/g, ' ')}
                </option>
              ))}
            </SelectField>
            <SelectField label="Level" value={r.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
              {difficulties.map((d) => (
                <option key={d} value={d}>
                  {difficultyLabels[d]}
                </option>
              ))}
            </SelectField>
            <SelectField label="Pricing" value={r.pricing} onChange={(e) => set('pricing', e.target.value)}>
              {pricings.map((p) => (
                <option key={p} value={p}>
                  {pricingLabels[p]}
                </option>
              ))}
            </SelectField>
            <SelectField label="Language" value={r.language} onChange={(e) => set('language', e.target.value)}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {languageLabels[l]}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <LinesField label="Technologies" value={r.technologies} onChange={(v) => set('technologies', v)} />
            <LinesField label="Roadmap topics" value={r.topics} onChange={(v) => set('topics', v)} hint="One per line as career/topic-key, e.g. frontend-development/html-basics." />
          </div>
          {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
          <div>
            <Button type="submit" aria-disabled={pending || undefined}>
              {pending ? 'Saving…' : isNew ? 'Create draft' : 'Save resource'}
            </Button>
          </div>
        </EditorSection>
      </form>
    </AdminPage>
  )
}

export function ResourceEditorPage() {
  const { slug = 'new' } = useParams()
  usePageTitle('Edit resource')
  const item = useEditable('admin-resource', slug, (s, signal) => adminApi.resource(s, signal).then((r) => r.resource))
  if (item.status === 'error')
    return (
      <AdminPage title="Resource">
        <LoadError title="This resource didn’t load" message={item.error.message} onRetry={item.retry} />
      </AdminPage>
    )
  if (item.status === 'loading') return <Loading title="Resource" />
  return <ResourceEditor key={slug} initial={item.data} />
}

/* -------------------------------------------------------------- Courses */

type CourseForm = Omit<AdminCourse, 'status' | 'managedBy' | 'updatedAt' | 'moduleCount' | 'lessonCount' | 'imageUrl' | 'duration' | 'modules'> & {
  imageUrl: string
  duration: string
  status: PublicationStatus
  modules: Array<Omit<ModuleEdit, 'lessons' | 'summary'> & { summary: string; lessons: Array<{ key: string; title: string; url: string; summary: string; topics: string[] }> }>
}

const emptyCourse = (): CourseForm => ({
  slug: '',
  title: '',
  description: '',
  provider: '',
  arrangedBy: 'provider',
  url: '',
  imageUrl: '',
  careers: [],
  technologies: [],
  difficulty: 'beginner',
  pricing: 'free',
  language: 'en',
  duration: '',
  objectives: [],
  status: 'draft',
  modules: [],
})

const toForm = (c: AdminCourse): CourseForm => ({
  ...c,
  imageUrl: c.imageUrl ?? '',
  duration: c.duration ?? '',
  modules: c.modules.map((m) => ({ ...m, summary: m.summary ?? '', lessons: m.lessons.map((l) => ({ ...l, summary: l.summary ?? '', topics: topicLines(l.topics) })) })),
})

function CourseEditor({ initial }: { initial: AdminCourse | null }) {
  const navigate = useNavigate()
  const [c, setC] = useState<CourseForm>(() => (initial ? toForm(initial) : emptyCourse()))
  const [current, setCurrent] = useState(initial)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const set = <K extends keyof CourseForm>(k: K, v: CourseForm[K]) => setC((p) => ({ ...p, [k]: v }))
  const isNew = !current

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    const body = {
      title: c.title,
      description: c.description,
      provider: c.provider,
      arrangedBy: c.arrangedBy,
      url: c.url.trim(),
      imageUrl: nullable(c.imageUrl),
      objectives: cleanLines(c.objectives),
      careers: cleanLines(c.careers),
      technologies: cleanLines(c.technologies),
      difficulty: c.difficulty,
      pricing: c.pricing,
      language: c.language,
      duration: nullable(c.duration),
      modules: c.modules.map((m) => ({
        key: m.key.trim(),
        title: m.title,
        summary: nullable(m.summary),
        lessons: m.lessons.map((l) => ({ key: l.key.trim(), title: l.title, url: l.url.trim(), summary: nullable(l.summary), topics: parseTopicLines(l.topics) })),
      })),
    }
    try {
      if (isNew) {
        const { course } = await adminApi.createCourse({ ...body, slug: c.slug.trim(), status: c.status })
        navigate(adminRoutes.course(course.slug), { replace: true })
      } else {
        const { course } = await adminApi.updateCourse(current.slug, body)
        setCurrent(course)
        setMessage({ tone: 'success', text: 'Saved. Learners’ completed lessons are kept; a removed lesson stops counting.' })
      }
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  return (
    <AdminPage
      title={isNew ? 'New course' : current.title}
      description={current ? <span className="flex flex-wrap items-center gap-2"><Pill value={current.status} /> <OwnerPill managedBy={current.managedBy} /></span> : 'New courses start as drafts. Every lesson must link to a real page you have reviewed.'}
      actions={
        current && (
          <>
            <ButtonLink to={routes.course(current.slug)} variant="secondary" size="sm">
              View page
            </ButtonLink>
            <DeleteControl kind="courses" slug={current.slug} noun="course" back={adminRoutes.contentTab('courses')} />
          </>
        )
      }
    >
      <Breadcrumbs items={[{ label: 'Content', to: adminRoutes.contentTab('courses') }, { label: isNew ? 'New course' : current.title }]} className="-mt-4 mb-6" />
      <form onSubmit={save} className="space-y-6">
        <EditorSection title="Course">
          {isNew && <TextField label="Slug" hint={KEY_HINT} value={c.slug} onChange={(e) => set('slug', e.target.value)} />}
          <TextField label="Title" value={c.title} maxLength={160} onChange={(e) => set('title', e.target.value)} />
          <TextAreaField label="Description" maxLength={800} rows={3} value={c.description} onChange={(e) => set('description', e.target.value)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Provider" value={c.provider} onChange={(e) => set('provider', e.target.value)} />
            <SelectField label="Arranged by" value={c.arrangedBy} onChange={(e) => set('arrangedBy', e.target.value as 'provider' | 'cairn')}>
              <option value="provider">The provider (their own course)</option>
              <option value="cairn">CAIRN (a guided path through free material)</option>
            </SelectField>
            <TextField label="Link" type="url" value={c.url} onChange={(e) => set('url', e.target.value)} />
            <TextField label="Image link" type="url" optional value={c.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} />
            <SelectField label="Level" value={c.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
              {difficulties.map((d) => (
                <option key={d} value={d}>
                  {difficultyLabels[d]}
                </option>
              ))}
            </SelectField>
            <SelectField label="Pricing" value={c.pricing} onChange={(e) => set('pricing', e.target.value)}>
              {pricings.map((p) => (
                <option key={p} value={p}>
                  {pricingLabels[p]}
                </option>
              ))}
            </SelectField>
            <SelectField label="Language" value={c.language} onChange={(e) => set('language', e.target.value)}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {languageLabels[l]}
                </option>
              ))}
            </SelectField>
            <TextField label="Duration" optional value={c.duration} onChange={(e) => set('duration', e.target.value)} />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <LinesField label="Objectives" value={c.objectives} onChange={(v) => set('objectives', v)} />
            <LinesField label="Career paths" value={c.careers} onChange={(v) => set('careers', v)} hint="Career slugs, one per line." />
            <LinesField label="Technologies" value={c.technologies} onChange={(v) => set('technologies', v)} />
          </div>
        </EditorSection>
        <EditorSection title="Modules and lessons" description="Reorder with the arrows. Keys are what learners’ completions refer to: keep them when you rename a lesson.">
          <ListEditor
            items={c.modules}
            onChange={(v) => set('modules', v)}
            noun="module"
            title={(m) => `${m.title || 'Untitled module'} · ${m.lessons.length} lessons`}
            create={() => ({ key: '', title: '', summary: '', lessons: [] })}
            render={(m, update) => (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <MiniField label="Key" value={m.key} onChange={(v) => update({ ...m, key: v })} />
                  <MiniField label="Title" value={m.title} onChange={(v) => update({ ...m, title: v })} className="sm:col-span-2" />
                </div>
                <MiniField label="Summary (optional)" value={m.summary} onChange={(v) => update({ ...m, summary: v })} />
                <ListEditor
                  items={m.lessons}
                  onChange={(lessons) => update({ ...m, lessons })}
                  noun="lesson"
                  title={(l) => l.title}
                  create={() => ({ key: '', title: '', url: '', summary: '', topics: [] })}
                  render={(l, upd) => (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <MiniField label="Key" value={l.key} onChange={(v) => upd({ ...l, key: v })} />
                      <MiniField label="Title" value={l.title} onChange={(v) => upd({ ...l, title: v })} />
                      <MiniField label="Link" type="url" value={l.url} onChange={(v) => upd({ ...l, url: v })} className="sm:col-span-2" />
                      <MiniField label="Summary (optional)" value={l.summary} onChange={(v) => upd({ ...l, summary: v })} className="sm:col-span-2" />
                      <LinesField label="Roadmap topics" value={l.topics} onChange={(v) => upd({ ...l, topics: v })} rows={2} hint="career/topic-key, one per line." optional />
                    </div>
                  )}
                />
              </div>
            )}
          />
        </EditorSection>
        {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
        <Button type="submit" aria-disabled={pending || undefined}>
          {pending ? 'Saving…' : isNew ? 'Create draft' : 'Save course'}
        </Button>
      </form>
    </AdminPage>
  )
}

export function CourseEditorPage() {
  const { slug = 'new' } = useParams()
  usePageTitle('Edit course')
  const item = useEditable('admin-course', slug, (s, signal) => adminApi.course(s, signal).then((r) => r.course))
  if (item.status === 'error')
    return (
      <AdminPage title="Course">
        <LoadError title="This course didn’t load" message={item.error.message} onRetry={item.retry} />
      </AdminPage>
    )
  if (item.status === 'loading') return <Loading title="Course" />
  return <CourseEditor key={slug} initial={item.data} />
}
