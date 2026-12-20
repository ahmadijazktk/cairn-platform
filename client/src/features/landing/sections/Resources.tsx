import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookMarked,
  FileText,
  Globe,
  GraduationCap,
  Languages,
  Library,
  type LucideIcon,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react'
import { useState } from 'react'
import { ButtonLink } from '@/components/ui/Button'
import { Container, IconTile, Section, SectionHeader } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { cn } from '@/lib/cn'
import { sampleResources, type ResourceCategory } from '../data'

type Filter = 'All' | ResourceCategory
const FILTERS: Filter[] = ['All', 'Documentation', 'Courses', 'Practice']

const categoryIcons: Record<ResourceCategory, LucideIcon> = {
  Documentation: FileText,
  Courses: GraduationCap,
  Practice: Terminal,
}

const principles: Array<{ title: string; detail: string; icon: LucideIcon }> = [
  { title: 'Chosen by people', detail: 'Every resource is reviewed before it is listed.', icon: BadgeCheck },
  { title: 'Original sources', detail: 'We link out and never copy anyone’s content.', icon: Globe },
  { title: 'Three languages', detail: 'Tutorials in English, Urdu and Hindi.', icon: Languages },
  { title: 'Precise filters', detail: 'Technology, level, price and format.', icon: SlidersHorizontal },
]

/** A small working sample of the directory: real resources, linking to their sources. */
function DirectorySample() {
  const [filter, setFilter] = useState<Filter>('All')
  const visible = filter === 'All' ? sampleResources : sampleResources.filter((r) => r.category === filter)

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 md:px-6">
        <div className="flex items-center gap-2.5">
          <IconTile icon={Library} size="sm" tone="ink" />
          <p className="text-sm font-semibold text-ink">Resource directory</p>
        </div>
        <span className="rounded-full bg-sunken px-2.5 py-1 text-xs text-ink-muted">Sample</span>
      </div>

      <div role="group" aria-label="Filter sample resources" className="flex flex-wrap gap-2 px-5 pt-4 md:px-6">
        {FILTERS.map((f) => {
          const active = f === filter
          return (
            <button
              key={f}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(f)}
              className={cn(
                'h-8 rounded-full px-3.5 text-[0.8125rem] font-medium transition-colors duration-150',
                active ? 'bg-ink text-canvas shadow-button' : 'bg-sunken text-ink-muted hover:text-ink',
              )}
            >
              {f}
            </button>
          )
        })}
      </div>

      <ul aria-live="polite" className="space-y-1 p-3 md:p-4">
        {visible.map((resource) => {
          const Icon = categoryIcons[resource.category]
          return (
            <li key={resource.name}>
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3.5 rounded-2xl p-3 transition-colors duration-150 hover:bg-sunken/70"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-accent-ink ring-1 ring-line">
                  <Icon aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-medium text-ink">{resource.name}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {resource.domain} · {resource.level}
                  </span>
                </span>
                <span className="hidden rounded-md bg-sunken px-2 py-1 text-xs text-ink-muted sm:inline">
                  {resource.pricing}
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="size-4 shrink-0 text-ink-muted transition-[translate,color] duration-200 group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-ink"
                  strokeWidth={2}
                />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function Resources() {
  return (
    <Section id="resources" aria-labelledby="resources-title" className="bg-surface/60 dark:bg-surface/30">
      <Container className="grid items-center gap-14 lg:grid-cols-2 lg:gap-16">
        <div className="lg:order-2">
          <SectionHeader
            id="resources-title"
            align="start"
            badge="Resource hub"
            badgeIcon={BookMarked}
            title="The best of the web, organised around your path"
            description="Official documentation, free and paid courses, practice platforms and YouTube tutorials, each placed where it helps most on your roadmap."
          />
          <ul className="mt-10 grid gap-x-6 gap-y-6 sm:grid-cols-2">
            {principles.map((item) => (
              <li key={item.title} className="flex gap-3.5">
                <IconTile icon={item.icon} size="sm" />
                <div>
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[0.8125rem] leading-5 text-ink-muted">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <ButtonLink to={routes.resources} className="mt-10">
            Browse resources
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>

        <div className="lg:order-1">
          <DirectorySample />
        </div>
      </Container>
    </Section>
  )
}
