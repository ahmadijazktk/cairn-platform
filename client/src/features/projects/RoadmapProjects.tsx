import { FolderGit2 } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { levelLabels, plural, statusLabels } from './projectMeta'
import type { RoadmapProjects } from './types'

const linkClass = 'font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

function note(data: RoadmapProjects, slug: string) {
  const mine = data.mine[slug]
  if (!mine) return null
  return mine.status === 'not-started' ? 'saved' : `${statusLabels[mine.status].toLowerCase()}, ${mine.percent}%`
}

/** Projects that practise one topic. Finishing a project never marks the topic complete. */
export function TopicProjects({ topicKey, data }: { topicKey: string; data: RoadmapProjects | null }) {
  const projects = data?.topics[topicKey] ?? []
  if (!data || projects.length === 0) return null
  return (
    <div>
      <h5 className="text-label font-medium text-ink-muted uppercase">Practise it in a project</h5>
      <ul className="mt-2 space-y-1.5">
        {projects.map((project) => {
          const n = note(data, project.slug)
          return (
            <li key={project.slug} className="flex items-start gap-2 text-sm">
              <FolderGit2 aria-hidden className="mt-0.5 size-4 shrink-0 text-lavender-ink" strokeWidth={2} />
              <span className="text-ink-muted">
                <Link to={routes.project(project.slug)} className={linkClass}>
                  {project.title}
                </Link>{' '}
                · {levelLabels[project.difficulty]}
                {n && ` · ${n}`}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Projects recommended for a whole stage. */
export function StageProjects({ stageKey, data }: { stageKey: string; data: RoadmapProjects | null }) {
  const projects = data?.stages[stageKey] ?? []
  if (!data || projects.length === 0) return null
  return (
    <div className="mt-6 rounded-xl px-4 py-3.5 text-sm ring-1 ring-line">
      <p className="font-medium text-ink">Projects for this stage</p>
      <ul className="mt-1.5 space-y-1.5">
        {projects.map((project) => (
          <li key={project.slug} className="text-ink-muted">
            <Link to={routes.project(project.slug)} className={linkClass}>
              {project.title}
            </Link>{' '}
            · {levelLabels[project.difficulty]} · {plural(project.taskCount, 'task')}
            {` · ${note(data, project.slug) ?? 'not started'}`}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Project progress is tracked separately; it never marks roadmap topics complete for you.</p>
    </div>
  )
}
