import { ArrowRight, ArrowUpRight, Route } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { Container, IconTile, Section, SectionHeader } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { featuredPaths, morePaths } from '../data'

const tileTones = ['accent', 'lavender', 'ink', 'lavender', 'accent', 'ink'] as const

export function CareerPaths() {
  return (
    <Section id="paths" aria-labelledby="paths-title" className="bg-surface/60 dark:bg-surface/30">
      <Container>
        <SectionHeader
          id="paths-title"
          badge="Career paths"
          badgeIcon={Route}
          title="Explore where tech can take you"
          description="Every path explains the work, the skills and tools involved, and a roadmap to get there. Your assessment is a starting point, never a limit."
        />

        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {featuredPaths.map((path, i) => (
            <li key={path.slug}>
              <Link
                to={routes.path(path.slug)}
                className="group card flex h-full flex-col p-6 transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-float"
              >
                <div className="flex items-start justify-between">
                  <IconTile icon={path.icon} tone={tileTones[i]} />
                  <span className="flex size-9 items-center justify-center rounded-full bg-sunken text-ink-muted transition-colors duration-200 group-hover:bg-ink group-hover:text-canvas">
                    <ArrowUpRight aria-hidden className="size-4" strokeWidth={2} />
                  </span>
                </div>
                <h3 className="mt-6 text-h3 font-semibold text-ink">{path.name}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{path.summary}</p>
                <ul aria-label="Key skills" className="mt-auto flex flex-wrap gap-1.5 pt-6">
                  {path.skills.map((skill) => (
                    <li key={skill} className="rounded-md bg-sunken px-2 py-1 text-xs font-medium text-ink-muted">
                      {skill}
                    </li>
                  ))}
                </ul>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col items-center gap-6">
          <p className="text-sm text-ink-muted">Seven more paths in the full catalog</p>
          <ul className="flex max-w-[52rem] flex-wrap justify-center gap-2">
            {morePaths.map(({ slug, name, icon: Icon }) => (
              <li key={slug}>
                <Link
                  to={routes.path(slug)}
                  className="inline-flex items-center gap-2 rounded-full bg-surface py-1.5 pr-3.5 pl-2 text-sm text-ink ring-1 ring-line transition-shadow duration-150 hover:ring-line-strong"
                >
                  <span className="flex size-6 items-center justify-center rounded-full bg-sunken">
                    <Icon aria-hidden className="size-3.5 text-accent-ink" strokeWidth={2} />
                  </span>
                  {name}
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink to={routes.paths} variant="secondary">
            View all career paths
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>
      </Container>
    </Section>
  )
}
