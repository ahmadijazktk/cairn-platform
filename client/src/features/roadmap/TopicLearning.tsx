import { ExternalLink, GraduationCap } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { IconTile } from '@/components/ui/Layout'
import { typeIcons, typeTones } from '@/features/resources/resourceIcons'
import { useRoadmapLearning } from '@/features/resources/resourcesApi'
import { SaveButton } from '@/features/resources/SaveButton'
import { difficultyLabels, linkDomain, pricingLabels, typeLabels } from '@/features/resources/types'

/**
 * The resources linked to one roadmap topic, and any course lessons that cover
 * it. The whole roadmap's recommendations load once and are cached, so opening
 * topics is instant after the first.
 */
export function TopicLearning({ career, topicKey }: { career: string; topicKey: string }) {
  const learning = useRoadmapLearning(career)

  if (learning.status === 'loading')
    return (
      <div aria-busy className="space-y-2">
        <h5 className="text-label font-medium text-ink-muted uppercase">Recommended learning resources</h5>
        <div className="h-14 animate-pulse rounded-xl bg-sunken" />
      </div>
    )

  if (learning.status === 'error')
    return (
      <div>
        <h5 className="text-label font-medium text-ink-muted uppercase">Recommended learning resources</h5>
        <p className="mt-1 text-sm text-ink-muted">
          Resources didn’t load.{' '}
          <button type="button" onClick={learning.retry} className="text-ink underline underline-offset-4">
            Try again
          </button>
        </p>
      </div>
    )

  const resources = learning.data.topics[topicKey] ?? []
  const courses = learning.data.courses[topicKey] ?? []
  if (resources.length === 0 && courses.length === 0) return null

  return (
    <div>
      <h5 className="text-label font-medium text-ink-muted uppercase">Recommended learning resources</h5>
      {resources.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-xl ring-1 ring-line">
          {resources.map((resource) => (
            <li key={resource.slug} className="group relative flex items-start gap-3 px-3 py-3 hover:bg-sunken/60 sm:px-4">
              <IconTile icon={typeIcons[resource.type]} tone={typeTones[resource.type]} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-ink outline-none group-hover:text-accent-ink after:absolute after:inset-0 after:content-[''] focus-visible:underline"
                >
                  {resource.title}
                  <span className="sr-only"> (opens {linkDomain(resource.url)} in a new tab)</span>
                </a>
                <p className="mt-0.5 text-[0.8125rem] leading-snug text-ink-muted">
                  {resource.provider} · {typeLabels[resource.type]} · {difficultyLabels[resource.difficulty]} ·{' '}
                  <span className={resource.pricing === 'free' ? 'font-medium text-accent-ink' : undefined}>
                    {pricingLabels[resource.pricing]}
                  </span>
                </p>
              </div>
              <div className="relative z-10 -my-1 flex items-center">
                <SaveButton slug={resource.slug} title={resource.title} />
                <ExternalLink aria-hidden className="ml-1 hidden size-4 text-ink-muted group-hover:text-ink sm:block" strokeWidth={2} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {courses.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {courses.map((course) => (
            <li key={`${course.slug}/${course.lessonKey}`} className="flex items-start gap-2 text-sm">
              <GraduationCap aria-hidden className="mt-0.5 size-4 shrink-0 text-lavender-ink" strokeWidth={2} />
              <span className="text-ink-muted">
                Covered in{' '}
                <Link to={routes.course(course.slug)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {course.title}
                </Link>{' '}
                · {course.lessonTitle}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
