import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  Clock,
  Compass,
  Milestone,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { ArrowLink } from '@/components/ui/ArrowLink'
import { Breadcrumbs, DifficultyMeter } from '@/components/ui/Feedback'
import { Container, IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { ResourceRow } from '@/features/resources/ResourceRow'
import { resourcesApi } from '@/features/resources/resourcesApi'
import { useQuery } from '@/lib/useQuery'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { NotFoundPage } from '@/pages/StatusPage'
import { useAuth } from '@/features/auth/authContext'
import { useCareerDetail, useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { PrimaryPathControl } from '@/features/careers/PrimaryPathControl'
import { careerIcon, fieldTones, getField, stageLevelLabels } from '@/features/careers/taxonomy'
import type { CareerDetail } from '@/features/careers/types'

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'responsibilities', label: 'What you’ll do' },
  { id: 'skills', label: 'Skills' },
  { id: 'technologies', label: 'Technologies' },
  { id: 'careers', label: 'Career opportunities' },
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'resources', label: 'Where to start' },
] as const

const sectionIds = sections.map((section) => section.id)

/** Tracks which section is currently being read, for the table of contents. */
function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string>(ids[0])

  useEffect(() => {
    const elements = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el))
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length > 0) {
          visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
          setActive(visible[0].target.id)
        }
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [ids])

  return active
}

function DetailSection({
  id,
  title,
  children,
  className,
}: {
  id: string
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('border-t border-line pt-10', className)}>
      <h2 id={`${id}-title`} className="text-[1.625rem] leading-tight font-semibold tracking-[-0.03em] text-ink">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  )
}

function KeyFacts({ path }: { path: CareerDetail }) {
  const entryRoles = path.roles.filter((role) => role.level === 'Entry')
  const facts = [
    { term: 'Difficulty', detail: <DifficultyMeter level={path.difficulty} /> },
    {
      term: 'Typical preparation',
      detail: (
        <span className="inline-flex items-center gap-2">
          <Clock aria-hidden className="size-4 text-ink-muted" strokeWidth={1.85} />
          {path.duration.label}
        </span>
      ),
      note: 'At 10–15 hours a week',
    },
    {
      term: 'Roadmap',
      detail: `${path.outline.length} stages`,
      note: path.roadmap ? `${path.roadmap.topicCount} topics · about ${path.roadmap.requiredHours} hours` : undefined,
    },
    {
      term: 'First role',
      detail: entryRoles[0]?.title ?? path.roles[0].title,
      note: `${path.roles.length} roles in this guide`,
    },
  ]

  return (
    <dl className="card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
      {facts.map((fact, i) => (
        <div
          key={fact.term}
          className={cn(
            'p-5 sm:p-6',
            i % 2 === 1 && 'border-l border-line',
            i >= 2 && 'border-t border-line lg:border-t-0',
            i === 2 && 'lg:border-l',
          )}
        >
          <dt className="text-label font-medium text-ink-muted uppercase">{fact.term}</dt>
          <dd className="mt-2.5 text-[0.9375rem] font-semibold text-ink">{fact.detail}</dd>
          {fact.note && <dd className="mt-1 text-xs text-ink-muted">{fact.note}</dd>}
        </div>
      ))}
    </dl>
  )
}

function RoadmapOutline({ path, signedIn }: { path: CareerDetail; signedIn: boolean }) {
  const last = path.outline.length - 1
  return (
    <>
      <p className="text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">
        {path.outline.length} stages and {path.roadmap?.topicCount ?? 0} topics, in the order they build on each other.
        Every topic explains what it is, why it matters and what you should be able to do afterwards.
      </p>
      <ol className="relative mt-8">
        {path.outline.map((stage, i) => {
          const required = stage.topics.filter((topic) => !topic.optional)
          const optional = stage.topics.length - required.length
          return (
            <li key={stage.key} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 pb-8 last:pb-0">
              {i !== last && (
                <span aria-hidden className="absolute top-11 bottom-1 left-5 w-px -translate-x-1/2 bg-line-strong" />
              )}
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                  i === 0 ? 'bg-ink text-canvas shadow-button' : 'bg-surface text-ink ring-1 ring-line-strong',
                )}
              >
                {i === last ? <Milestone aria-hidden className="size-4" strokeWidth={2} /> : i + 1}
                <span className="sr-only">Stage {i + 1}</span>
              </span>
              <div className="pt-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-semibold tracking-[-0.015em] text-ink">{stage.title}</h3>
                  <span className="text-sm text-ink-muted tabular-nums">
                    {stageLevelLabels[stage.level]} · about {stage.requiredHours} h
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{stage.description}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {required.map((topic) => (
                    <li key={topic.key} className="rounded-md bg-sunken px-2 py-1 text-xs font-medium text-ink-muted">
                      {topic.title}
                    </li>
                  ))}
                  {optional > 0 && (
                    <li className="rounded-md px-2 py-1 text-xs font-medium text-ink-muted ring-1 ring-line">
                      +{optional} optional
                    </li>
                  )}
                </ul>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="mt-8 flex flex-col gap-4 rounded-xl bg-sunken/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-ink-muted">
          {signedIn
            ? 'Open the full roadmap to read each topic and tick it off. Your progress is saved to your account.'
            : 'With a free account you can open every topic in detail and track your progress as you go.'}
        </p>
        <ButtonLink to={routes.roadmapFor(path.slug)} variant="secondary" size="sm" className="shrink-0 self-start sm:self-auto">
          {signedIn ? 'Open the full roadmap' : 'Sign in to open it'}
          <ArrowRight aria-hidden />
        </ButtonLink>
      </div>
    </>
  )
}

export function PathDetailPage() {
  const { slug } = useParams()
  const detail = useCareerDetail(slug ?? null)
  if (detail.status === 'error') {
    if (detail.error.status === 404) return <NotFoundPage />
    return (
      <Container className="py-16 md:py-24">
        <LoadError title="This career guide couldn’t load" message={detail.error.message} onRetry={detail.retry} />
      </Container>
    )
  }
  if (detail.status === 'loading') return <DetailSkeleton />
  return <PathDetail key={detail.data.slug} path={detail.data} />
}

function DetailSkeleton() {
  return (
    <Container className="pt-10 pb-20 md:pt-14" aria-busy aria-label="Loading career guide">
      <div className="h-4 w-56 animate-pulse rounded bg-sunken" />
      <div className="mt-10 flex gap-8">
        <div className="size-16 shrink-0 animate-pulse rounded-2xl bg-sunken" />
        <div className="flex-1 space-y-4">
          <div className="h-12 w-2/3 animate-pulse rounded-lg bg-sunken" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-sunken" />
        </div>
      </div>
      <div className="mt-12 h-28 animate-pulse rounded-2xl bg-sunken" />
    </Container>
  )
}

/** The first few beginner-friendly resources for a path, straight from the library. */
function PathResources({ slug, title, link }: { slug: string; title: string; link: string }) {
  const query = `path=${encodeURIComponent(slug)}&level=beginner&pageSize=5`
  const result = useQuery(query, (signal) => resourcesApi.list(query, signal))
  if (result.status === 'error')
    return (
      <p className="text-sm text-ink-muted">
        Resources didn’t load.{' '}
        <button type="button" onClick={result.retry} className="text-ink underline underline-offset-4">
          Try again
        </button>
      </p>
    )
  if (!result.data) return <div aria-busy className="card h-64 animate-pulse" />
  return (
    <>
      <ul className="card divide-y divide-line overflow-hidden">
        {result.data.items.map((resource) => (
          <ResourceRow key={resource.slug} resource={resource} />
        ))}
      </ul>
      <ArrowLink to={link} className="mt-5">
        All resources for {title}
      </ArrowLink>
    </>
  )
}

function PathDetail({ path }: { path: CareerDetail }) {
  usePageTitle(path.title)
  const { status } = useAuth()
  const signedIn = status === 'authenticated'
  const careers = useCareers()
  const field = getField(path.field)
  const active = useActiveSection(sectionIds)
  const related = (careers.data ?? []).filter((item) => path.related.includes(item.slug))
  const resourcesLink = `${routes.resources}?path=${path.slug}`

  return (
    <>
      <header className="pt-10 pb-10 md:pt-14 md:pb-14">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Career paths', to: routes.paths },
              { label: field.name, to: `${routes.paths}?field=${field.id}` },
              { label: path.title },
            ]}
          />
          <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
            <IconTile icon={careerIcon(path.slug)} tone={fieldTones[path.field]} size="lg" className="size-16 md:mt-2" />
            <div className="min-w-0">
              <h1 className="text-display font-semibold text-balance text-ink">{path.title}</h1>
              <p className="mt-4 max-w-[38rem] text-lede text-pretty text-ink-muted">{path.tagline}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <PrimaryPathControl slug={path.slug} title={path.title} size="lg" />
                <ButtonLink to="#roadmap" size="lg" variant="secondary">
                  See the roadmap
                </ButtonLink>
              </div>
            </div>
          </div>
          <div className="mt-12">
            <KeyFacts path={path} />
          </div>
        </Container>
      </header>

      <Container className="pb-20 md:pb-28">
        <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-28">
              <p className="text-label font-medium text-ink-muted uppercase">On this page</p>
              <ul className="mt-4 space-y-0.5 border-l border-line">
                {sections.map((section) => (
                  <li key={section.id}>
                    <Link
                      to={`#${section.id}`}
                      aria-current={active === section.id ? 'location' : undefined}
                      className={cn(
                        '-ml-px block border-l-2 py-1.5 pl-4 text-sm transition-colors duration-150',
                        active === section.id
                          ? 'border-ink font-medium text-ink'
                          : 'border-transparent text-ink-muted hover:text-ink',
                      )}
                    >
                      {section.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="min-w-0 max-w-[48rem] space-y-14">
            <DetailSection id="overview" title="Overview">
              <div className="space-y-4 text-[1.0625rem] leading-relaxed text-pretty text-ink">
                {path.overview.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
              <div className="mt-8 rounded-[1.25rem] bg-lavender/10 p-5 ring-1 ring-lavender/25 sm:p-6">
                <h3 className="text-sm font-semibold text-ink">This path may suit you if</h3>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {path.goodFit.map((item) => (
                    <li key={item} className="flex gap-2 text-sm leading-snug text-ink-muted">
                      <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-lavender-ink" strokeWidth={2.25} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </DetailSection>

            <DetailSection id="responsibilities" title="What you’ll do day to day">
              <p className="mb-6 text-[1.0625rem] leading-relaxed text-pretty text-ink">{path.dayToDay}</p>
              <ol className="divide-y divide-line">
                {path.responsibilities.map((item, i) => (
                  <li key={item} className="flex gap-5 py-3.5 first:pt-0 last:pb-0">
                    <span className="w-6 shrink-0 pt-px text-sm font-medium text-ink-muted tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[0.9375rem] leading-relaxed text-ink">{item}</span>
                  </li>
                ))}
              </ol>
            </DetailSection>

            <DetailSection id="skills" title="Skills you’ll need">
              <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <div>
                  <h3 className="text-label font-medium text-ink-muted uppercase">Technical</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {path.skills.core.map((skill) => (
                      <li
                        key={skill}
                        className="rounded-full bg-surface px-3.5 py-1.5 text-sm font-medium text-ink ring-1 ring-line"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-label font-medium text-ink-muted uppercase">Professional</h3>
                  <ul className="mt-3 space-y-2">
                    {path.skills.professional.map((skill) => (
                      <li key={skill} className="flex items-center gap-2 text-sm text-ink">
                        <span aria-hidden className="size-1.5 rounded-full bg-lavender" />
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </DetailSection>

            <section aria-labelledby="prerequisites-title" className="-mt-4">
              <h3 id="prerequisites-title" className="text-label font-medium text-ink-muted uppercase">
                Before you start
              </h3>
              <ul className="mt-3 space-y-2">
                {path.prerequisites.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
                    <Check aria-hidden className="mt-1 size-4 shrink-0 text-lavender-ink" strokeWidth={2.25} />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <DetailSection id="technologies" title="Technologies and tools">
              <dl className="card divide-y divide-line">
                {path.technologies.map((group) => (
                  <div key={group.group} className="grid gap-2 px-5 py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6 sm:px-6">
                    <dt className="pt-1 text-sm font-medium text-ink-muted">{group.group}</dt>
                    <dd>
                      <ul className="flex flex-wrap gap-1.5">
                        {group.items.map((item) => (
                          <li key={item} className="rounded-md bg-sunken px-2.5 py-1 text-sm font-medium text-ink">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-ink-muted">
                You do not need all of these. Most people learn one option from each group well.
              </p>
            </DetailSection>

            <DetailSection id="careers" title="Career opportunities">
              <ul className="grid gap-3 sm:grid-cols-2">
                {path.roles.map((role) => (
                  <li key={role.title} className="flex items-center gap-3 rounded-2xl p-4 ring-1 ring-line">
                    <IconTile icon={Briefcase} tone="neutral" size="sm" />
                    <span className="min-w-0 flex-1 text-[0.9375rem] font-medium text-ink">{role.title}</span>
                    <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                      {role.level}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <h3 className="text-label font-medium text-ink-muted uppercase">Where these roles are found</h3>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink">{path.industries.join(' · ')}</p>
              </div>
            </DetailSection>

            <DetailSection id="roadmap" title="The roadmap">
              <RoadmapOutline path={path} signedIn={signedIn} />
            </DetailSection>

            <DetailSection id="resources" title="Where to start learning">
              <PathResources slug={path.slug} title={path.title} link={resourcesLink} />
            </DetailSection>
          </div>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related-title" className="mt-20 border-t border-line pt-10 md:mt-24">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="related-title" className="text-xl font-semibold tracking-[-0.025em] text-ink">
                Related paths
              </h2>
              <ArrowLink to={routes.paths}>All career paths</ArrowLink>
            </div>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {related.map((item) => (
                <li key={item.slug}>
                  <Link
                    to={routes.path(item.slug)}
                    className="group card flex h-full items-start gap-4 p-5 transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-float"
                  >
                    <IconTile icon={careerIcon(item.slug)} tone={fieldTones[item.field]} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold tracking-[-0.015em] text-ink">{item.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{item.tagline}</p>
                    </div>
                    <ArrowUpRight
                      aria-hidden
                      className="size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink"
                      strokeWidth={2}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section
          aria-labelledby="path-cta-title"
          className="tone-inverse mt-16 overflow-hidden rounded-[2rem] bg-canvas text-ink md:mt-20"
        >
          <div className="grid gap-10 p-8 sm:p-10 md:p-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <p className="text-label font-medium text-ink-muted uppercase">Next step</p>
              <h2 id="path-cta-title" className="mt-4 max-w-[20ch] text-h2 font-semibold text-balance">
                Ready to take the first step towards {path.title}?
              </h2>
              <p className="mt-4 max-w-[34rem] text-lede text-pretty text-ink-muted">
                Make it your path to track the roadmap topic by topic, and pair it with the free resources for this
                path. The assessment, which will check how well this path fits you, is on its way.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <ButtonLink to={resourcesLink} size="lg">
                Explore the resources
                <ArrowRight aria-hidden />
              </ButtonLink>
              <ButtonLink to={routes.assessment} size="lg" variant="secondary">
                <Compass aria-hidden />
                About the assessment
              </ButtonLink>
            </div>
          </div>
        </section>

      </Container>
    </>
  )
}
