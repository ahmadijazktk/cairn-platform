import { ArrowUpRight, GraduationCap } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { IconTile } from '@/components/ui/Layout'
import { courseMeta } from './courseMeta'
import type { CourseSummary } from './types'

/** One course in a list; the whole row opens its detail page. `aside` holds extra status, such as progress. */
export function CourseRow({ course, aside }: { course: CourseSummary; aside?: ReactNode }) {
  return (
    <li className="group relative flex gap-4 px-5 py-5 transition-colors duration-150 hover:bg-sunken/60 sm:px-6">
      <IconTile icon={GraduationCap} tone="lavender" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold tracking-[-0.015em] text-ink">
              <Link
                to={routes.course(course.slug)}
                className="outline-none group-hover:text-accent-ink after:absolute after:inset-0 after:content-[''] focus-visible:underline"
              >
                {course.title}
              </Link>
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {course.arrangedBy === 'cairn' ? `${course.provider} material, arranged by CAIRN` : course.provider}
            </p>
          </div>
          <ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink" strokeWidth={2} />
        </div>
        <p className="mt-2 line-clamp-2 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{course.description}</p>
        <p className="mt-3 text-[0.8125rem] text-ink-muted">{courseMeta(course).join(' · ')}</p>
        {aside && <div className="relative z-10 mt-4">{aside}</div>}
      </div>
    </li>
  )
}
