import { useState } from 'react'
import { useParams } from 'react-router'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormAlert, SelectField, Spinner, TextAreaField, TextField } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { routes } from '@/config/site'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi } from './adminApi'
import { adminRoutes } from './access'
import { AdminPage, ConfirmDialog, EditorSection, LinesField, ListEditor, MiniArea, MiniField, OwnerPill, Pill } from './AdminParts'
import { cleanLines } from './adminFormat'
import type { CareerAdminDetail, CareerProfileEdit, StageEdit, TopicEdit } from './types'

const fields = [
  ['software', 'Software'],
  ['design', 'Design'],
  ['data-ai', 'Data & AI'],
  ['infrastructure', 'Infrastructure'],
  ['security', 'Security'],
  ['quality', 'Quality'],
] as const

function errorText(err: unknown) {
  if (err instanceof ApiError) return Object.values(err.fieldErrors)[0] ? `${err.message} ${Object.values(err.fieldErrors).join(' ')}` : err.message
  return 'That didn’t save. Please try again.'
}

function ProfileForm({ detail, onSaved }: { detail: CareerAdminDetail; onSaved: (d: CareerAdminDetail) => void }) {
  const [p, setP] = useState<CareerProfileEdit>(() => structuredClone(detail.career))
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const set = <K extends keyof CareerProfileEdit>(key: K, value: CareerProfileEdit[K]) => setP((prev) => ({ ...prev, [key]: value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    try {
      const { slug: _slug, ...rest } = p
      void _slug
      const body = {
        ...rest,
        overview: cleanLines(p.overview),
        responsibilities: cleanLines(p.responsibilities),
        prerequisites: cleanLines(p.prerequisites),
        industries: cleanLines(p.industries),
        goodFit: cleanLines(p.goodFit),
        skills: { core: cleanLines(p.skills.core), professional: cleanLines(p.skills.professional) },
        technologies: p.technologies.map((t) => ({ group: t.group.trim(), items: cleanLines(t.items) })).filter((t) => t.group),
        roles: p.roles.filter((r) => r.title.trim()),
        related: p.related.filter((r) => r !== p.slug),
      }
      onSaved(await adminApi.saveCareer(p.slug, body))
      setMessage({ tone: 'success', text: 'Career details saved. Learners see the change straight away.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={save}>
      <EditorSection title="Career details" description="What learners read on the career page and in recommendations.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Title" value={p.title} maxLength={80} onChange={(e) => set('title', e.target.value)} />
          <SelectField label="Field" value={p.field} onChange={(e) => set('field', e.target.value)}>
            {fields.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField label="Tagline" value={p.tagline} maxLength={160} onChange={(e) => set('tagline', e.target.value)} />
        <TextAreaField label="Summary" maxLength={600} rows={3} value={p.summary} onChange={(e) => set('summary', e.target.value)} />
        <LinesField label="Overview paragraphs" value={p.overview} onChange={(v) => set('overview', v)} hint="One paragraph per line." rows={5} />
        <TextAreaField label="A day in the role" maxLength={1200} rows={3} value={p.dayToDay} onChange={(e) => set('dayToDay', e.target.value)} />
        <div className="grid gap-5 sm:grid-cols-2">
          <LinesField label="Responsibilities" value={p.responsibilities} onChange={(v) => set('responsibilities', v)} />
          <LinesField label="Prerequisites" value={p.prerequisites} onChange={(v) => set('prerequisites', v)} />
          <LinesField label="Core skills" value={p.skills.core} onChange={(v) => set('skills', { ...p.skills, core: v })} />
          <LinesField label="Professional skills" value={p.skills.professional} onChange={(v) => set('skills', { ...p.skills, professional: v })} />
          <LinesField label="Industries" value={p.industries} onChange={(v) => set('industries', v)} />
          <LinesField label="A good fit if you…" value={p.goodFit} onChange={(v) => set('goodFit', v)} />
        </div>
        <div className="grid gap-5 sm:grid-cols-4">
          <SelectField label="Difficulty" value={p.difficulty} onChange={(e) => set('difficulty', Number(e.target.value) as 1 | 2 | 3)}>
            <option value={1}>Beginner-friendly</option>
            <option value={2}>Moderate</option>
            <option value={3}>Challenging</option>
          </SelectField>
          <TextField label="Duration label" value={p.duration.label} onChange={(e) => set('duration', { ...p.duration, label: e.target.value })} />
          <TextField label="Min months" type="number" min={1} max={60} value={p.duration.minMonths} onChange={(e) => set('duration', { ...p.duration, minMonths: Number(e.target.value) })} />
          <TextField label="Max months" type="number" min={1} max={60} value={p.duration.maxMonths} onChange={(e) => set('duration', { ...p.duration, maxMonths: Number(e.target.value) })} />
        </div>
        <div>
          <h3 className="mb-3 text-sm font-medium text-ink">Technologies by group</h3>
          <ListEditor
            items={p.technologies}
            onChange={(v) => set('technologies', v)}
            noun="group"
            title={(t) => t.group}
            create={() => ({ group: '', items: [] })}
            render={(t, update) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <MiniField label="Group" value={t.group} onChange={(v) => update({ ...t, group: v })} />
                <LinesField label="Technologies" value={t.items} onChange={(v) => update({ ...t, items: v })} rows={3} />
              </div>
            )}
          />
        </div>
        <div>
          <h3 className="mb-3 text-sm font-medium text-ink">Job titles</h3>
          <ListEditor
            items={p.roles}
            onChange={(v) => set('roles', v)}
            noun="role"
            title={(r) => `${r.title} (${r.level})`}
            create={() => ({ title: '', level: 'Entry' as const })}
            render={(r, update) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <MiniField label="Title" value={r.title} onChange={(v) => update({ ...r, title: v })} />
                <SelectField label="Level" value={r.level} onChange={(e) => update({ ...r, level: e.target.value as 'Entry' | 'Mid' | 'Senior' })}>
                  <option>Entry</option>
                  <option>Mid</option>
                  <option>Senior</option>
                </SelectField>
              </div>
            )}
          />
        </div>
        <LinesField label="Related careers" value={p.related} onChange={(v) => set('related', v)} hint="Career slugs, one per line, for example backend-development." rows={3} />
        {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
        <div>
          <Button type="submit" aria-disabled={pending || undefined}>
            {pending ? 'Saving…' : 'Save career details'}
          </Button>
        </div>
      </EditorSection>
    </form>
  )
}

const newTopic = (): TopicEdit => ({ key: '', title: '', summary: '', why: '', prerequisites: [], concepts: [], outcome: '', hours: 4, optional: false, formerKeys: [] })
const newStage = (): StageEdit => ({ key: '', title: '', level: 'foundation', description: '', objectives: [], skills: [], technologies: [], exercises: [], outcomes: [], checkpoint: '', topics: [newTopic()] })

function RoadmapForm({ detail, onSaved }: { detail: CareerAdminDetail; onSaved: (d: CareerAdminDetail) => void }) {
  const [stages, setStages] = useState<StageEdit[]>(() => structuredClone(detail.roadmap.stages))
  const [retired, setRetired] = useState<string[]>(() => [...detail.roadmap.retiredTopicKeys])
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const usage = detail.usage.topics

  async function save() {
    setPending(true)
    setMessage(null)
    try {
      const clean = stages.map((s) => ({
        ...s,
        key: s.key.trim(),
        objectives: cleanLines(s.objectives),
        skills: cleanLines(s.skills),
        technologies: cleanLines(s.technologies),
        exercises: cleanLines(s.exercises),
        outcomes: cleanLines(s.outcomes),
        topics: s.topics.map((t) => ({ ...t, key: t.key.trim(), concepts: cleanLines(t.concepts), prerequisites: cleanLines(t.prerequisites), formerKeys: cleanLines(t.formerKeys), hours: Number(t.hours) })),
      }))
      const saved = await adminApi.saveRoadmap(detail.career.slug, { stages: clean, retiredTopicKeys: cleanLines(retired) })
      onSaved(saved)
      setMessage({ tone: 'success', text: `Roadmap saved as version ${saved.roadmap.version}.` })
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  return (
    <EditorSection
      title="Roadmap"
      description={
        <>
          Learner progress is stored against topic keys. To rename a key, keep the old one in “Former keys”. To remove a topic someone completed, add its key to “Retired keys”;
          the save is refused otherwise. Topics that resources, courses, quizzes or projects link to can’t be removed until those links change.
        </>
      }
    >
      <ListEditor
        items={stages}
        onChange={setStages}
        noun="stage"
        min={3}
        title={(s) => `${s.title || 'Untitled stage'} · ${s.topics.length} topics`}
        create={newStage}
        render={(s, update) => (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <MiniField label="Key" value={s.key} onChange={(v) => update({ ...s, key: v })} placeholder="kebab-case" />
              <MiniField label="Title" value={s.title} onChange={(v) => update({ ...s, title: v })} />
              <SelectField label="Level" value={s.level} onChange={(e) => update({ ...s, level: e.target.value as StageEdit['level'] })}>
                <option value="foundation">Foundation</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </SelectField>
            </div>
            <MiniArea label="Description" value={s.description} onChange={(v) => update({ ...s, description: v })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <LinesField label="Objectives" value={s.objectives} onChange={(v) => update({ ...s, objectives: v })} rows={3} />
              <LinesField label="Outcomes" value={s.outcomes} onChange={(v) => update({ ...s, outcomes: v })} rows={3} />
              <LinesField label="Exercises" value={s.exercises} onChange={(v) => update({ ...s, exercises: v })} rows={3} />
              <LinesField label="Skills" value={s.skills} onChange={(v) => update({ ...s, skills: v })} rows={3} />
              <LinesField label="Technologies" value={s.technologies} onChange={(v) => update({ ...s, technologies: v })} rows={3} />
              <MiniArea label="Checkpoint" value={s.checkpoint} onChange={(v) => update({ ...s, checkpoint: v })} rows={3} />
            </div>
            <div>
              <h4 className="mb-2 text-sm font-medium text-ink">Topics</h4>
              <ListEditor
                items={s.topics}
                onChange={(topics) => update({ ...s, topics })}
                noun="topic"
                min={1}
                title={(t) => {
                  const u = usage[t.key]
                  const bits = [t.title || 'Untitled topic', t.optional ? 'optional' : null, u?.completions ? `${u.completions} completed` : null, u?.links.length ? `${u.links.length} linked` : null]
                  return bits.filter(Boolean).join(' · ')
                }}
                create={newTopic}
                render={(t, upd) => (
                  <div className="space-y-4">
                    {usage[t.key]?.links.length ? (
                      <p className="text-xs text-ink-muted">Linked from: {usage[t.key]!.links.map((l) => `${l.type} “${l.title}”`).join(', ')}</p>
                    ) : null}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <MiniField label="Key" value={t.key} onChange={(v) => upd({ ...t, key: v })} />
                      <MiniField label="Title" value={t.title} onChange={(v) => upd({ ...t, title: v })} />
                      <MiniField label="Hours" type="number" value={t.hours} onChange={(v) => upd({ ...t, hours: Number(v) })} />
                    </div>
                    <MiniArea label="What learners study" value={t.summary} onChange={(v) => upd({ ...t, summary: v })} rows={2} />
                    <MiniArea label="Why it matters" value={t.why} onChange={(v) => upd({ ...t, why: v })} rows={2} />
                    <MiniArea label="Outcome" value={t.outcome} onChange={(v) => upd({ ...t, outcome: v })} rows={2} />
                    <div className="grid gap-4 sm:grid-cols-3">
                      <LinesField label="Key concepts" value={t.concepts} onChange={(v) => upd({ ...t, concepts: v })} rows={3} />
                      <LinesField label="Prerequisites" value={t.prerequisites} onChange={(v) => upd({ ...t, prerequisites: v })} rows={3} hint="Keys of earlier topics." optional />
                      <LinesField label="Former keys" value={t.formerKeys} onChange={(v) => upd({ ...t, formerKeys: v })} rows={3} hint="Old keys, so progress carries over." optional />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" checked={t.optional} onChange={(e) => upd({ ...t, optional: e.target.checked })} className="size-4 accent-[#142641]" />
                      Optional topic (does not count towards stage completion)
                    </label>
                  </div>
                )}
              />
            </div>
          </div>
        )}
      />
      <LinesField label="Retired keys" value={retired} onChange={setRetired} hint="Keys removed on purpose. Completions of them are kept but no longer counted." rows={3} optional />
      {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
      <div>
        <Button aria-disabled={pending || undefined} onClick={() => void save()}>
          {pending ? 'Saving…' : 'Save roadmap'}
        </Button>
      </div>
    </EditorSection>
  )
}

function Editor({ initial }: { initial: CareerAdminDetail }) {
  const [detail, setDetail] = useState(initial)
  const [version, setVersion] = useState(0)
  const [confirm, setConfirm] = useState<'revert' | 'status' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const c = detail.career
  const replace = (d: CareerAdminDetail, remount = false) => {
    setDetail(d)
    if (remount) setVersion((v) => v + 1)
  }

  async function run(action: () => Promise<CareerAdminDetail>) {
    setBusy(true)
    setError(null)
    try {
      replace(await action(), true)
      setConfirm(null)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminPage
      title={c.title}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <Pill value={c.status} /> <OwnerPill managedBy={c.managedBy} /> · {detail.usage.learners} learners following · roadmap v{detail.roadmap.version ?? '—'}
        </span>
      }
      actions={
        <>
          <ButtonLink to={routes.path(c.slug)} variant="secondary" size="sm">
            View page
          </ButtonLink>
          <Button variant="secondary" size="sm" onClick={() => setConfirm('status')}>
            {c.status === 'published' ? 'Unpublish' : 'Publish'}
          </Button>
          {c.managedBy === 'admin' && c.hasAuthoredContent && (
            <Button variant="ghost" size="sm" onClick={() => setConfirm('revert')}>
              Revert to content files
            </Button>
          )}
        </>
      }
    >
      <Breadcrumbs items={[{ label: 'Content', to: adminRoutes.contentTab('careers') }, { label: c.title }]} className="-mt-4 mb-6" />
      {detail.warnings.length > 0 && (
        <FormAlert tone="info" title="Worth checking" className="mb-6">
          {detail.warnings.join(' ')}
        </FormAlert>
      )}
      <div key={version} className="space-y-6">
        <ProfileForm detail={detail} onSaved={(d) => replace(d)} />
        <RoadmapForm detail={detail} onSaved={(d) => replace(d, true)} />
      </div>
      <ConfirmDialog
        open={confirm === 'status'}
        onClose={() => setConfirm(null)}
        title={c.status === 'published' ? 'Unpublish this career?' : 'Publish this career?'}
        confirmLabel={c.status === 'published' ? 'Unpublish' : 'Publish'}
        pending={busy}
        error={error}
        onConfirm={() => void run(() => adminApi.setCareerStatus(c.slug, c.status === 'published' ? 'draft' : 'published'))}
      >
        {c.status === 'published' ? (
          <p>It leaves the career list and recommendations, and nobody new can choose it. The {detail.usage.learners} learners following it keep their roadmap and progress.</p>
        ) : (
          <p>It returns to the career list and recommendations.</p>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'revert'}
        onClose={() => setConfirm(null)}
        title="Revert to the content files?"
        confirmLabel="Revert"
        pending={busy}
        error={error}
        onConfirm={() => void run(() => adminApi.revertCareer(c.slug))}
      >
        <p>Your edits to this career and its roadmap are replaced by the version in the repository’s content files. Publication status stays as it is.</p>
        <p>If the content files would drop topics learners completed, nothing changes and you’ll see why.</p>
      </ConfirmDialog>
    </AdminPage>
  )
}

export function CareerEditorPage() {
  const { slug = '' } = useParams()
  usePageTitle('Edit career')
  const detail = useQuery(`admin-career:${slug}`, (signal) => adminApi.career(slug, signal))
  if (detail.status === 'error')
    return (
      <AdminPage title="Career">
        <LoadError title="This career didn’t load" message={detail.error.message} onRetry={detail.retry} />
      </AdminPage>
    )
  if (!detail.data)
    return (
      <AdminPage title="Career">
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      </AdminPage>
    )
  return <Editor key={slug} initial={detail.data} />
}
