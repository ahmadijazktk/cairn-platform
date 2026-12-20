import { ExternalLink } from 'lucide-react'
import { IconTile } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'
import { typeIcons, typeTones } from './resourceIcons'
import { SaveButton } from './SaveButton'
import { difficultyLabels, languageLabels, linkDomain, pricingLabels, type Resource, typeLabels } from './types'

/**
 * One resource in a list: the title opens the original source in a new tab,
 * and the save button keeps it in the learner's list.
 */
export function ResourceRow({ resource, compact = false }: { resource: Resource; compact?: boolean }) {
  const tags = [
    typeLabels[resource.type],
    difficultyLabels[resource.difficulty],
    pricingLabels[resource.pricing],
    ...(resource.language !== 'en' ? [languageLabels[resource.language]] : []),
    ...(resource.duration ? [resource.duration] : []),
  ]

  return (
    <li className={cn('group relative flex gap-4 transition-colors duration-150 hover:bg-sunken/60', compact ? 'px-5 py-4' : 'px-5 py-5 sm:px-6')}>
      <IconTile icon={typeIcons[resource.type]} tone={typeTones[resource.type]} size={compact ? 'sm' : 'md'} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold tracking-[-0.015em] text-ink">
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="outline-none group-hover:text-accent-ink after:absolute after:inset-0 after:content-[''] focus-visible:underline"
              >
                {resource.title}
                <span className="sr-only"> (opens {linkDomain(resource.url)} in a new tab)</span>
              </a>
            </h3>
            <p className="mt-0.5 truncate text-xs text-ink-muted">
              {resource.provider} · {linkDomain(resource.url)}
            </p>
          </div>
          <div className="relative z-10 -mt-1.5 -mr-2 flex items-center gap-0.5">
            <SaveButton slug={resource.slug} title={resource.title} />
            <ExternalLink aria-hidden className="mx-1 size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink" strokeWidth={2} />
          </div>
        </div>
        {!compact && <p className="mt-2 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{resource.description}</p>}
        <ul aria-label="Details" className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className={cn(
                'rounded-md px-2 py-0.5 text-xs font-medium',
                tag === 'Free' ? 'bg-accent/12 text-accent-ink' : 'bg-sunken text-ink-muted',
              )}
            >
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}
