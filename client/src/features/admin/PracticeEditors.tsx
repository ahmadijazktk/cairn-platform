import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert, SelectField, TextAreaField, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { usePageTitle } from '@/lib/usePageTitle'
import { adminApi } from './adminApi'
import { adminRoutes } from './access'
import { AdminPage, EditorSection, LinesField, ListEditor, MiniArea, MiniField, OwnerPill, Pill } from './AdminParts'
import { cleanLines } from './adminFormat'
import { DeleteControl, EditorLoading } from './EditorControls'
import { errorText, KEY_HINT, parseTopicLines, topicLines, useEditable } from './editorKit'
import type { AdminProject, AdminQuiz, MilestoneEdit, PublicationStatus, QuestionEdit } from './types'

const levels = ['beginner', 'intermediate', 'advanced'] as const
const levelLabel = (l: string) => l.charAt(0).toUpperCase() + l.slice(1)

/* -------------------------------------------------------------- Quizzes */

type QuestionForm = Omit<QuestionEdit, 'topic' | 'code'> & { topic: string; codeLanguage: string; codeSource: string }
type QuizForm = Omit<AdminQuiz, 'questions' | 'stage' | 'questionCount' | 'managedBy' | 'updatedAt'> & { stage: string; questions: QuestionForm[] }

const newQuestion = (n: number): QuestionForm => ({
  key: `q${n}`,
  type: 'single',
  prompt: '',
  codeLanguage: '',
  codeSource: '',
  options: [
    { key: 'a', text: '' },
    { key: 'b', text: '' },
  ],
  answer: ['a'],
  explanation: '',
  difficulty: 'beginner',
  topic: '',
})

const quizToForm = (q: AdminQuiz): QuizForm => ({
  ...q,
  stage: q.stage ? `${q.stage.career}/${q.stage.stageKey}` : '',
  questions: q.questions.map((x) => ({ ...x, topic: `${x.topic.career}/${x.topic.topicKey}`, codeLanguage: x.code?.language ?? '', codeSource: x.code?.source ?? '' })),
})

const emptyQuiz = (): QuizForm => ({
  slug: '',
  title: '',
  description: '',
  kind: 'topic',
  careers: [],
  technologies: [],
  stage: '',
  difficulty: 'beginner',
  minutes: 10,
  passingScore: 70,
  instructions: [],
  questions: [newQuestion(1)],
  status: 'draft',
})

function QuestionFields({ q, update }: { q: QuestionForm; update: (q: QuestionForm) => void }) {
  const multiple = q.type === 'multiple'
  const toggle = (key: string) =>
    update({ ...q, answer: multiple ? (q.answer.includes(key) ? q.answer.filter((a) => a !== key) : [...q.answer, key]) : [key] })
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <MiniField label="Key" value={q.key} onChange={(v) => update({ ...q, key: v })} />
        <SelectField
          label="Type"
          value={q.type}
          onChange={(e) => {
            const type = e.target.value as QuestionForm['type']
            if (type === 'true-false')
              update({ ...q, type, options: [{ key: 'true', text: 'True' }, { key: 'false', text: 'False' }], answer: ['true'] })
            else update({ ...q, type, answer: q.answer.slice(0, type === 'single' ? 1 : undefined) })
          }}
        >
          <option value="single">One correct answer</option>
          <option value="multiple">Several correct answers</option>
          <option value="true-false">True or false</option>
        </SelectField>
        <SelectField label="Level" value={q.difficulty} onChange={(e) => update({ ...q, difficulty: e.target.value as QuestionForm['difficulty'] })}>
          {levels.map((l) => (
            <option key={l} value={l}>
              {levelLabel(l)}
            </option>
          ))}
        </SelectField>
      </div>
      <MiniArea label="Question" value={q.prompt} onChange={(v) => update({ ...q, prompt: v })} rows={2} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Options {multiple ? '(tick every correct one)' : '(choose the correct one)'}</legend>
        <ul className="space-y-2">
          {q.options.map((o, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`answer-${q.key}`}
                aria-label={`Option ${o.key} is correct`}
                checked={q.answer.includes(o.key)}
                onChange={() => toggle(o.key)}
                className="size-4 shrink-0 accent-[#142641]"
              />
              <span className="w-12 shrink-0 font-mono text-xs text-ink-muted">{o.key}</span>
              <input
                aria-label={`Option ${o.key} text`}
                value={o.text}
                disabled={q.type === 'true-false'}
                onChange={(e) => update({ ...q, options: q.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                className="h-9 min-w-0 flex-1 rounded-lg bg-surface px-3 text-sm text-ink ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:bg-sunken"
              />
              {q.type !== 'true-false' && q.options.length > 2 && (
                <Button size="sm" variant="ghost" onClick={() => update({ ...q, options: q.options.filter((_, j) => j !== i), answer: q.answer.filter((a) => a !== o.key) })}>
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        {q.type !== 'true-false' && q.options.length < 6 && (
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={() => {
              const used = new Set(q.options.map((o) => o.key))
              const key = 'abcdefgh'.split('').find((k) => !used.has(k)) ?? `o${q.options.length + 1}`
              update({ ...q, options: [...q.options, { key, text: '' }] })
            }}
          >
            Add option
          </Button>
        )}
      </fieldset>
      <MiniArea label="Explanation (shown after submitting)" value={q.explanation} onChange={(v) => update({ ...q, explanation: v })} rows={2} />
      <div className="grid gap-4 sm:grid-cols-3">
        <MiniField label="Roadmap topic" placeholder="career/topic-key" value={q.topic} onChange={(v) => update({ ...q, topic: v })} />
        <MiniField label="Code language (optional)" value={q.codeLanguage} onChange={(v) => update({ ...q, codeLanguage: v })} />
      </div>
      {q.codeLanguage && <MiniArea label="Code" value={q.codeSource} onChange={(v) => update({ ...q, codeSource: v })} rows={4} />}
    </div>
  )
}

function QuizEditor({ initial }: { initial: AdminQuiz | null }) {
  const navigate = useNavigate()
  const [q, setQ] = useState<QuizForm>(() => (initial ? quizToForm(initial) : emptyQuiz()))
  const [current, setCurrent] = useState(initial)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const set = <K extends keyof QuizForm>(k: K, v: QuizForm[K]) => setQ((p) => ({ ...p, [k]: v }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    const [stageCareer = '', stageKey = ''] = q.stage.split('/')
    const body = {
      title: q.title,
      description: q.description,
      kind: q.kind,
      careers: cleanLines(q.careers),
      technologies: cleanLines(q.technologies),
      stage: q.stage.trim() ? { career: stageCareer.trim(), stageKey: stageKey.trim() } : null,
      difficulty: q.difficulty,
      minutes: Number(q.minutes),
      passingScore: Number(q.passingScore),
      instructions: cleanLines(q.instructions),
      questions: q.questions.map((x) => ({
        key: x.key.trim(),
        type: x.type,
        prompt: x.prompt,
        code: x.codeLanguage.trim() && x.codeSource.trim() ? { language: x.codeLanguage.trim(), source: x.codeSource } : null,
        options: x.options,
        answer: x.answer,
        explanation: x.explanation,
        difficulty: x.difficulty,
        topic: parseTopicLines([x.topic])[0] ?? { career: '', topicKey: '' },
      })),
    }
    try {
      if (!current) {
        const { quiz } = await adminApi.createQuiz({ ...body, slug: q.slug.trim(), status: 'draft' })
        navigate(adminRoutes.quiz(quiz.slug), { replace: true })
      } else {
        const { quiz } = await adminApi.updateQuiz(current.slug, body)
        setCurrent(quiz)
        setMessage({ tone: 'success', text: 'Saved. Past attempts keep the questions they were given.' })
      }
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  return (
    <AdminPage
      title={current ? current.title : 'New quiz'}
      description={current ? <span className="flex flex-wrap items-center gap-2"><Pill value={current.status} /> <OwnerPill managedBy={current.managedBy} /> · {current.questionCount} questions</span> : 'New quizzes start as drafts. Publish from the content list once the questions are checked.'}
      actions={
        current && (
          <>
            {current.status === 'published' && (
              <ButtonLink to={routes.quiz(current.slug)} variant="secondary" size="sm">
                Try it
              </ButtonLink>
            )}
            <DeleteControl kind="quizzes" slug={current.slug} noun="quiz" back={adminRoutes.contentTab('quizzes')} />
          </>
        )
      }
    >
      <Breadcrumbs items={[{ label: 'Content', to: adminRoutes.contentTab('quizzes') }, { label: current ? current.title : 'New quiz' }]} className="-mt-4 mb-6" />
      <form onSubmit={save} className="space-y-6">
        <EditorSection title="Quiz">
          {!current && <TextField label="Slug" hint={KEY_HINT} value={q.slug} onChange={(e) => set('slug', e.target.value)} />}
          <TextField label="Title" value={q.title} maxLength={160} onChange={(e) => set('title', e.target.value)} />
          <TextAreaField label="Description" maxLength={600} rows={2} value={q.description} onChange={(e) => set('description', e.target.value)} />
          <div className="grid gap-5 sm:grid-cols-4">
            <SelectField label="Kind" value={q.kind} onChange={(e) => set('kind', e.target.value as QuizForm['kind'])}>
              <option value="topic">Topic check</option>
              <option value="stage">Stage assessment</option>
              <option value="technology">Technology</option>
              <option value="career">Career</option>
              <option value="general">General</option>
            </SelectField>
            <SelectField label="Level" value={q.difficulty} onChange={(e) => set('difficulty', e.target.value as QuizForm['difficulty'])}>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {levelLabel(l)}
                </option>
              ))}
            </SelectField>
            <TextField label="Minutes" type="number" min={1} max={120} value={q.minutes} onChange={(e) => set('minutes', Number(e.target.value))} />
            <TextField label="Pass mark (%)" type="number" min={1} max={100} value={q.passingScore} onChange={(e) => set('passingScore', Number(e.target.value))} />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <LinesField label="Career paths" value={q.careers} onChange={(v) => set('careers', v)} hint="Career slugs, one per line." />
            <LinesField label="Technologies" value={q.technologies} onChange={(v) => set('technologies', v)} />
            <LinesField label="Instructions" value={q.instructions} onChange={(v) => set('instructions', v)} optional />
          </div>
          <TextField label="Roadmap stage" optional hint="For stage assessments: career/stage-key." value={q.stage} onChange={(e) => set('stage', e.target.value)} />
        </EditorSection>
        <EditorSection title="Questions" description="Each question links to the roadmap topic it tests. Keys identify questions in learners’ results: never reuse one for a different question.">
          <ListEditor
            items={q.questions}
            onChange={(v) => set('questions', v)}
            noun="question"
            title={(x, i) => x.prompt || `Question ${i + 1}`}
            create={() => newQuestion(q.questions.length + 1)}
            render={(x, update) => <QuestionFields q={x} update={update} />}
          />
        </EditorSection>
        {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
        <Button type="submit" aria-disabled={pending || undefined}>
          {pending ? 'Saving…' : current ? 'Save quiz' : 'Create draft'}
        </Button>
      </form>
    </AdminPage>
  )
}

export function QuizEditorPage() {
  const { slug = 'new' } = useParams()
  usePageTitle('Edit quiz')
  const item = useEditable('admin-quiz', slug, (s, signal) => adminApi.quiz(s, signal).then((r) => r.quiz))
  if (item.status === 'error')
    return (
      <AdminPage title="Quiz">
        <LoadError title="This quiz didn’t load" message={item.error.message} onRetry={item.retry} />
      </AdminPage>
    )
  if (item.status === 'loading') return <EditorLoading title="Quiz" />
  return <QuizEditor key={slug} initial={item.data} />
}

/* ------------------------------------------------------------- Projects */

type ProjectForm = Omit<AdminProject, 'topics' | 'stages' | 'managedBy' | 'updatedAt' | 'learners' | 'taskCount' | 'milestones'> & {
  topics: string[]
  stages: string[]
  milestones: Array<Omit<MilestoneEdit, 'tasks'> & { tasks: Array<{ key: string; title: string; detail: string }> }>
  status: PublicationStatus
}

const listFields = [
  ['skills', 'Skills'],
  ['technologies', 'Technologies'],
  ['stack', 'Suggested stack'],
  ['objectives', 'Learning objectives'],
  ['features', 'Features to build'],
  ['technicalRequirements', 'Technical requirements'],
  ['deliverables', 'Deliverables'],
  ['acceptanceCriteria', 'Acceptance criteria'],
  ['prerequisites', 'Prerequisites'],
  ['resources', 'Resource slugs'],
] as const

const emptyProject = (): ProjectForm => ({
  slug: '',
  title: '',
  summary: '',
  overview: '',
  problem: '',
  career: 'frontend-development',
  difficulty: 'beginner',
  hours: 10,
  skills: [],
  technologies: [],
  objectives: [],
  features: [],
  technicalRequirements: [],
  stack: [],
  deliverables: [],
  acceptanceCriteria: [],
  prerequisites: [],
  stages: [],
  topics: [],
  resources: [],
  milestones: [],
  status: 'draft',
})

const projectToForm = (p: AdminProject): ProjectForm => ({
  ...p,
  topics: topicLines(p.topics),
  stages: p.stages.map((s) => `${s.career}/${s.stageKey}`),
  milestones: p.milestones.map((m) => ({ ...m, tasks: m.tasks.map((t) => ({ ...t, detail: t.detail ?? '' })) })),
})

function ProjectEditor({ initial }: { initial: AdminProject | null }) {
  const navigate = useNavigate()
  const [p, setP] = useState<ProjectForm>(() => (initial ? projectToForm(initial) : emptyProject()))
  const [current, setCurrent] = useState(initial)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)
  const set = <K extends keyof ProjectForm>(k: K, v: ProjectForm[K]) => setP((prev) => ({ ...prev, [k]: v }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    const body = {
      title: p.title,
      summary: p.summary,
      overview: p.overview,
      problem: p.problem,
      career: p.career,
      difficulty: p.difficulty,
      hours: Number(p.hours),
      ...Object.fromEntries(listFields.map(([k]) => [k, cleanLines(p[k])])),
      topics: parseTopicLines(p.topics),
      stages: parseTopicLines(p.stages).map((s) => ({ career: s.career, stageKey: s.topicKey })),
      milestones: p.milestones.map((m) => ({
        key: m.key.trim(),
        title: m.title,
        summary: m.summary,
        guidance: cleanLines(m.guidance),
        tasks: m.tasks.map((t) => ({ key: t.key.trim(), title: t.title, detail: t.detail.trim() || null })),
      })),
    }
    try {
      if (!current) {
        const { project } = await adminApi.createProject({ ...body, slug: p.slug.trim(), status: 'draft' })
        navigate(adminRoutes.project(project.slug), { replace: true })
      } else {
        const r = await adminApi.updateProject(current.slug, body)
        setCurrent(r.project)
        setMessage(
          r.removedTasks.length
            ? { tone: 'info', text: `Saved. ${r.removedTasks.length} task(s) were removed (${r.removedTasks.join(', ')}); learners’ ticks for them stay stored but no longer count.` }
            : { tone: 'success', text: 'Saved.' },
        )
      }
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  return (
    <AdminPage
      title={current ? current.title : 'New project'}
      description={current ? <span className="flex flex-wrap items-center gap-2"><Pill value={current.status} /> <OwnerPill managedBy={current.managedBy} /> · {current.learners} learners · {current.taskCount} tasks</span> : 'New projects start as drafts.'}
      actions={
        current && (
          <>
            <ButtonLink to={routes.project(current.slug)} variant="secondary" size="sm">
              View page
            </ButtonLink>
            <DeleteControl kind="projects" slug={current.slug} noun="project" back={adminRoutes.contentTab('projects')} />
          </>
        )
      }
    >
      <Breadcrumbs items={[{ label: 'Content', to: adminRoutes.contentTab('projects') }, { label: current ? current.title : 'New project' }]} className="-mt-4 mb-6" />
      <form onSubmit={save} className="space-y-6">
        <EditorSection title="Project">
          {!current && <TextField label="Slug" hint={KEY_HINT} value={p.slug} onChange={(e) => set('slug', e.target.value)} />}
          <TextField label="Title" value={p.title} maxLength={160} onChange={(e) => set('title', e.target.value)} />
          <TextAreaField label="Summary" maxLength={240} rows={2} value={p.summary} onChange={(e) => set('summary', e.target.value)} />
          <TextAreaField label="Overview" maxLength={2000} rows={4} value={p.overview} onChange={(e) => set('overview', e.target.value)} />
          <TextAreaField label="The problem it solves" maxLength={1000} rows={3} value={p.problem} onChange={(e) => set('problem', e.target.value)} />
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField label="Career path" hint="Career slug." value={p.career} onChange={(e) => set('career', e.target.value)} />
            <SelectField label="Level" value={p.difficulty} onChange={(e) => set('difficulty', e.target.value as ProjectForm['difficulty'])}>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {levelLabel(l)}
                </option>
              ))}
            </SelectField>
            <TextField label="Hours" type="number" min={1} max={500} value={p.hours} onChange={(e) => set('hours', Number(e.target.value))} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {listFields.map(([k, label]) => (
              <LinesField key={k} label={label} value={p[k]} onChange={(v) => set(k, v)} rows={3} />
            ))}
            <LinesField label="Roadmap topics" value={p.topics} onChange={(v) => set('topics', v)} hint="career/topic-key, one per line." rows={3} />
            <LinesField label="Roadmap stages" value={p.stages} onChange={(v) => set('stages', v)} hint="career/stage-key, one per line." rows={3} optional />
          </div>
        </EditorSection>
        <EditorSection title="Milestones and tasks" description="Learners tick tasks off by key. Removing a task keeps their ticks stored, but they stop counting.">
          <ListEditor
            items={p.milestones}
            onChange={(v) => set('milestones', v)}
            noun="milestone"
            title={(m) => `${m.title || 'Untitled milestone'} · ${m.tasks.length} tasks`}
            create={() => ({ key: '', title: '', summary: '', guidance: [], tasks: [{ key: '', title: '', detail: '' }] })}
            render={(m: ProjectForm['milestones'][number], update) => (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <MiniField label="Key" value={m.key} onChange={(v) => update({ ...m, key: v })} />
                  <MiniField label="Title" value={m.title} onChange={(v) => update({ ...m, title: v })} className="sm:col-span-2" />
                </div>
                <MiniArea label="Summary" value={m.summary} onChange={(v) => update({ ...m, summary: v })} rows={2} />
                <LinesField label="Guidance" value={m.guidance} onChange={(v) => update({ ...m, guidance: v })} rows={2} optional />
                <ListEditor
                  items={m.tasks}
                  onChange={(tasks) => update({ ...m, tasks })}
                  noun="task"
                  min={1}
                  collapsible={false}
                  title={(t) => t.title}
                  create={() => ({ key: '', title: '', detail: '' })}
                  render={(t, upd) => (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <MiniField label="Key" value={t.key} onChange={(v) => upd({ ...t, key: v })} />
                      <MiniField label="Task" value={t.title} onChange={(v) => upd({ ...t, title: v })} className="sm:col-span-2" />
                      <MiniField label="Detail (optional)" value={t.detail} onChange={(v) => upd({ ...t, detail: v })} className="sm:col-span-3" />
                    </div>
                  )}
                />
              </div>
            )}
          />
        </EditorSection>
        {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
        <Button type="submit" aria-disabled={pending || undefined}>
          {pending ? 'Saving…' : current ? 'Save project' : 'Create draft'}
        </Button>
      </form>
    </AdminPage>
  )
}

export function ProjectEditorPage() {
  const { slug = 'new' } = useParams()
  usePageTitle('Edit project')
  const item = useEditable('admin-project', slug, (s, signal) => adminApi.project(s, signal).then((r) => r.project))
  if (item.status === 'error')
    return (
      <AdminPage title="Project">
        <LoadError title="This project didn’t load" message={item.error.message} onRetry={item.retry} />
      </AdminPage>
    )
  if (item.status === 'loading') return <EditorLoading title="Project" />
  return <ProjectEditor key={slug} initial={item.data} />
}
