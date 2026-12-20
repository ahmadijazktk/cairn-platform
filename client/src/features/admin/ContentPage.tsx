import { FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { FilterSelect, Pagination } from '@/components/ui/Filters'
import { Spinner } from '@/components/ui/Form'
import { SearchField } from '@/components/ui/SearchField'
import { LoadError } from '@/features/careers/LoadError'
import { timeAgo } from '@/features/community/meta'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useDebounced } from '@/lib/useDebounced'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi, type ContentKind } from './adminApi'
import { adminRoutes } from './access'
import { AdminPage, OwnerPill, Pill, TableWrap } from './AdminParts'
import type { PublicationStatus } from './types'

const tabs = [
  { id: 'careers', label: 'Careers & roadmaps' },
  { id: 'resources', label: 'Resources' },
  { id: 'courses', label: 'Courses' },
  { id: 'quizzes', label: 'Quizzes' },
  { id: 'projects', label: 'Projects' },
] as const
type Tab = (typeof tabs)[number]['id']

/** Changes publication from the list. Learners keep their progress whatever the status. */
function StatusSelect({ kind, slug, status, onChanged }: { kind: ContentKind; slug: string; status: PublicationStatus; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <label className="sr-only" htmlFor={`status-${kind}-${slug}`}>
        Status of {slug}
      </label>
      <select
        id={`status-${kind}-${slug}`}
        value={status}
        disabled={busy}
        onChange={async (e) => {
          setBusy(true)
          setError(null)
          try {
            await adminApi.setStatus(kind, slug, e.target.value as PublicationStatus)
            onChanged()
          } catch (err) {
            setError(err instanceof ApiError ? (Object.values(err.fieldErrors)[0] ?? err.message) : 'Didn’t save.')
          } finally {
            setBusy(false)
          }
        }}
        className="h-8 cursor-pointer rounded-lg bg-surface px-2 text-sm text-ink ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <option value="published">Published</option>
        <option value="draft">Draft</option>
        <option value="archived">Archived</option>
      </select>
      {error && (
        <p role="alert" className="mt-1 max-w-[14rem] text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
      <Spinner /> Loading {what}…
    </p>
  )
}

function CareersTab() {
  const list = useQuery('admin-careers', (signal) => adminApi.careers(signal))
  if (list.status === 'error') return <LoadError title="Careers didn’t load" message={list.error.message} onRetry={list.retry} />
  if (!list.data) return <Loading what="careers" />
  return (
    <>
      <p className="mb-4 max-w-[48rem] text-sm leading-relaxed text-ink-muted">
        Careers come from the content files in the repository. Editing one here makes it admin-managed, so redeploys stop overwriting it; you can revert to the content files at any time.
        Adding a brand-new career needs a code change (its discovery scoring is part of the code).
      </p>
      <TableWrap label="Career paths">
        <thead>
          <tr>
            <th scope="col">Career</th>
            <th scope="col">Status</th>
            <th scope="col">Source</th>
            <th scope="col">Roadmap</th>
            <th scope="col">Learners</th>
          </tr>
        </thead>
        <tbody>
          {list.data.items.map((c) => (
            <tr key={c.slug}>
              <td>
                <Link to={adminRoutes.career(c.slug)} className="font-medium text-ink hover:underline">
                  {c.title}
                </Link>
              </td>
              <td>
                <Pill value={c.status} />
              </td>
              <td>
                <OwnerPill managedBy={c.managedBy} />
              </td>
              <td className="text-ink-muted tabular-nums">
                {c.stages} stages · {c.topics} topics · v{c.roadmapVersion ?? '—'}
              </td>
              <td className="tabular-nums">{c.learners}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </>
  )
}

function useListFilters() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const query = useDebounced(q.trim())
  const key = `${query}|${status}`
  const [paging, setPaging] = useState({ key, page: 1 })
  const page = paging.key === key ? paging.page : 1
  return { q, setQ, status, setStatus, query, key, page, setPage: (p: number) => setPaging({ key, page: p }) }
}

function Filters({ f, newTo, newLabel }: { f: ReturnType<typeof useListFilters>; newTo: string; newLabel: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <SearchField label="Search" value={f.q} onChange={f.setQ} placeholder="Search titles and descriptions" className="min-w-[16rem] flex-1" />
      <FilterSelect label="Status" value={f.status} onChange={f.setStatus} className="w-40">
        <option value="">Any status</option>
        <option value="published">Published</option>
        <option value="draft">Draft</option>
        <option value="archived">Archived</option>
      </FilterSelect>
      <ButtonLink to={newTo} size="md">
        <Plus aria-hidden />
        {newLabel}
      </ButtonLink>
    </div>
  )
}

const empty = (what: string) => (
  <EmptyState icon={FileText} title={`No ${what} match`}>
    Try another search or status.
  </EmptyState>
)

function ResourcesTab() {
  const f = useListFilters()
  const list = useQuery(`admin-resources:${f.key}:${f.page}`, (signal) => adminApi.resources({ q: f.query, status: f.status, page: f.page }, signal))
  return (
    <>
      <Filters f={f} newTo={adminRoutes.resource('new')} newLabel="New resource" />
      {list.status === 'error' ? (
        <LoadError title="Resources didn’t load" message={list.error.message} onRetry={list.retry} />
      ) : !list.data ? (
        <Loading what="resources" />
      ) : list.data.items.length === 0 ? (
        empty('resources')
      ) : (
        <>
          <TableWrap label="Resources">
            <thead>
              <tr>
                <th scope="col">Resource</th>
                <th scope="col">Status</th>
                <th scope="col">Source</th>
                <th scope="col">Link check</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((r) => (
                <tr key={r.slug}>
                  <td>
                    <Link to={adminRoutes.resource(r.slug)} className="font-medium text-ink hover:underline">
                      {r.title}
                    </Link>
                    <span className="block text-xs text-ink-muted">{r.provider}</span>
                  </td>
                  <td>
                    <StatusSelect kind="resources" slug={r.slug} status={r.status} onChanged={list.retry} />
                  </td>
                  <td>
                    <OwnerPill managedBy={r.managedBy} />
                  </td>
                  <td className="text-ink-muted">{r.verification.checkedAt ? `${r.verification.status} · ${timeAgo(r.verification.checkedAt)}` : 'Not checked'}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination className="mt-4" page={f.page} pageCount={Math.ceil(list.data.total / 25)} onChange={f.setPage} />
        </>
      )}
    </>
  )
}

function CoursesTab() {
  const f = useListFilters()
  const list = useQuery(`admin-courses:${f.key}:${f.page}`, (signal) => adminApi.courses({ q: f.query, status: f.status, page: f.page }, signal))
  return (
    <>
      <Filters f={f} newTo={adminRoutes.course('new')} newLabel="New course" />
      {list.status === 'error' ? (
        <LoadError title="Courses didn’t load" message={list.error.message} onRetry={list.retry} />
      ) : !list.data ? (
        <Loading what="courses" />
      ) : list.data.items.length === 0 ? (
        empty('courses')
      ) : (
        <>
          <TableWrap label="Courses">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Status</th>
                <th scope="col">Source</th>
                <th scope="col">Structure</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((c) => (
                <tr key={c.slug}>
                  <td>
                    <Link to={adminRoutes.course(c.slug)} className="font-medium text-ink hover:underline">
                      {c.title}
                    </Link>
                    <span className="block text-xs text-ink-muted">{c.provider}</span>
                  </td>
                  <td>
                    <StatusSelect kind="courses" slug={c.slug} status={c.status} onChanged={list.retry} />
                  </td>
                  <td>
                    <OwnerPill managedBy={c.managedBy} />
                  </td>
                  <td className="text-ink-muted tabular-nums">
                    {c.moduleCount} modules · {c.lessonCount} lessons
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination className="mt-4" page={f.page} pageCount={Math.ceil(list.data.total / 25)} onChange={f.setPage} />
        </>
      )}
    </>
  )
}

function QuizzesTab() {
  const f = useListFilters()
  const list = useQuery(`admin-quizzes:${f.key}:${f.page}`, (signal) => adminApi.quizzes({ q: f.query, status: f.status, page: f.page }, signal))
  return (
    <>
      <Filters f={f} newTo={adminRoutes.quiz('new')} newLabel="New quiz" />
      {list.status === 'error' ? (
        <LoadError title="Quizzes didn’t load" message={list.error.message} onRetry={list.retry} />
      ) : !list.data ? (
        <Loading what="quizzes" />
      ) : list.data.items.length === 0 ? (
        empty('quizzes')
      ) : (
        <>
          <TableWrap label="Quizzes">
            <thead>
              <tr>
                <th scope="col">Quiz</th>
                <th scope="col">Status</th>
                <th scope="col">Source</th>
                <th scope="col">Questions</th>
                <th scope="col">Attempts</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((q) => (
                <tr key={q.slug}>
                  <td>
                    <Link to={adminRoutes.quiz(q.slug)} className="font-medium text-ink hover:underline">
                      {q.title}
                    </Link>
                    <span className="block text-xs text-ink-muted capitalize">
                      {q.kind} · {q.difficulty}
                    </span>
                  </td>
                  <td>
                    <StatusSelect kind="quizzes" slug={q.slug} status={q.status} onChanged={list.retry} />
                  </td>
                  <td>
                    <OwnerPill managedBy={q.managedBy} />
                  </td>
                  <td className="tabular-nums">{q.questionCount}</td>
                  <td className="tabular-nums">{q.attempts}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination className="mt-4" page={f.page} pageCount={Math.ceil(list.data.total / 25)} onChange={f.setPage} />
        </>
      )}
    </>
  )
}

function ProjectsTab() {
  const list = useQuery('admin-projects', (signal) => adminApi.projects(signal))
  return (
    <>
      <div className="mb-5 flex justify-end">
        <ButtonLink to={adminRoutes.project('new')}>
          <Plus aria-hidden />
          New project
        </ButtonLink>
      </div>
      {list.status === 'error' ? (
        <LoadError title="Projects didn’t load" message={list.error.message} onRetry={list.retry} />
      ) : !list.data ? (
        <Loading what="projects" />
      ) : (
        <TableWrap label="Projects">
          <thead>
            <tr>
              <th scope="col">Project</th>
              <th scope="col">Status</th>
              <th scope="col">Source</th>
              <th scope="col">Tasks</th>
              <th scope="col">Learners</th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((p) => (
              <tr key={p.slug}>
                <td>
                  <Link to={adminRoutes.project(p.slug)} className="font-medium text-ink hover:underline">
                    {p.title}
                  </Link>
                  <span className="block text-xs text-ink-muted capitalize">
                    {p.career.replace(/-/g, ' ')} · {p.difficulty} · {p.hours} h
                  </span>
                </td>
                <td>
                  <StatusSelect kind="projects" slug={p.slug} status={p.status} onChanged={list.retry} />
                </td>
                <td>
                  <OwnerPill managedBy={p.managedBy} />
                </td>
                <td className="tabular-nums">{p.taskCount}</td>
                <td className="tabular-nums">{p.learners}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </>
  )
}

/** Every kind of learning content in one place. */
export function ContentPage() {
  usePageTitle('Content')
  const [params, setParams] = useSearchParams()
  const tab = (tabs.find((t) => t.id === params.get('tab'))?.id ?? 'careers') as Tab
  return (
    <AdminPage title="Content" description="Publish, unpublish and edit what learners see. Archived and draft items disappear from catalogues; learners who already started them keep their progress.">
      <div role="tablist" aria-label="Content type" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={cn('h-9 shrink-0 rounded-full px-4 text-sm whitespace-nowrap transition-colors', tab === t.id ? 'bg-ink font-medium text-canvas' : 'text-ink-muted hover:bg-ink/5 hover:text-ink')}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-6">
        {tab === 'careers' && <CareersTab />}
        {tab === 'resources' && <ResourcesTab />}
        {tab === 'courses' && <CoursesTab />}
        {tab === 'quizzes' && <QuizzesTab />}
        {tab === 'projects' && <ProjectsTab />}
      </div>
    </AdminPage>
  )
}
