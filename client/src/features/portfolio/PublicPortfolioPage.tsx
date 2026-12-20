import { ExternalLink } from 'lucide-react'
import { useParams } from 'react-router'
import { SocialIcon } from '@/components/brand/SocialIcons'
import { Avatar } from '@/components/ui/Avatar'
import { Container } from '@/components/ui/Layout'
import { LoadError } from '@/features/careers/LoadError'
import { levelLabels } from '@/features/projects/projectMeta'
import { linkDomain } from '@/features/resources/types'
import { assetUrl } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { StatusPage } from '@/pages/StatusPage'
import { portfolioApi } from './portfolioApi'
import type { PublicEntry, PublicPortfolio } from './types'

/** Links written by the portfolio owner: opened without passing on who sent the visitor, and not endorsed. */
const outbound = { target: '_blank', rel: 'noopener noreferrer nofollow ugc' } as const

function ProjectLinks({ entry }: { entry: PublicEntry }) {
  if (!entry.repoUrl && !entry.liveUrl) return null
  return (
    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {entry.liveUrl && (
        <a href={entry.liveUrl} {...outbound} className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Live: {linkDomain(entry.liveUrl)}
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      )}
      {entry.repoUrl && (
        <a href={entry.repoUrl} {...outbound} className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          <SocialIcon network="github" className="size-3.5" />
          Code: {entry.repoUrl.replace(/^https:\/\/(www\.)?/, '')}
        </a>
      )}
    </p>
  )
}

function Screenshots({ entry, large }: { entry: PublicEntry; large: boolean }) {
  if (entry.images.length === 0) return null
  const [first, ...rest] = entry.images
  return (
    <div className="space-y-3">
      <a href={assetUrl(first!.url)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-sunken ring-1 ring-line">
        <img src={assetUrl(first!.url)} alt={`Screenshot of ${entry.title}`} loading="lazy" className={cn('w-full object-cover object-top', large ? 'aspect-[16/10]' : 'aspect-[16/9]')} />
      </a>
      {large && rest.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {rest.slice(0, 3).map((image, i) => (
            <a key={image.id} href={assetUrl(image.url)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg bg-sunken ring-1 ring-line">
              <img src={assetUrl(image.url)} alt={`Screenshot ${i + 2} of ${entry.title}`} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

function ProjectEntry({ entry, featured }: { entry: PublicEntry; featured: boolean }) {
  const hasImages = entry.images.length > 0
  return (
    <article className={cn('grid gap-8 border-t border-line py-10', hasImages && (featured ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]' : 'md:grid-cols-[minmax(0,1fr)_18rem]'))}>
      <div className="min-w-0">
        <p className="text-xs text-ink-muted">
          {featured && <span className="mr-2 font-medium text-lavender-ink">Featured</span>}
          {entry.project ? `CAIRN project · ${levelLabels[entry.project.difficulty]}` : 'Independent project'}
        </p>
        <h3 className={cn('mt-1 font-semibold tracking-[-0.02em] text-ink', featured ? 'text-h3' : 'text-lg')}>{entry.title}</h3>
        <p className="mt-3 max-w-[40rem] text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink-muted">{entry.description}</p>
        {entry.technologies.length > 0 && <p className="mt-4 font-mono text-xs text-ink-muted">{entry.technologies.join('  /  ')}</p>}
        <ProjectLinks entry={entry} />
        {(entry.learned || entry.challenges) && (
          <details className="group mt-5 max-w-[40rem] rounded-xl ring-1 ring-line">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-ink marker:hidden">
              <span className="mr-2 inline-block text-ink-muted transition-transform group-open:rotate-90">›</span>
              What I learned{entry.challenges ? ' and the challenges' : ''}
            </summary>
            <div className="space-y-4 px-4 pb-4 text-sm leading-relaxed text-ink-muted">
              {entry.learned && <p className="whitespace-pre-line">{entry.learned}</p>}
              {entry.challenges && (
                <div>
                  <p className="text-label font-medium uppercase">Challenges</p>
                  <p className="mt-1 whitespace-pre-line">{entry.challenges}</p>
                </div>
              )}
            </div>
          </details>
        )}
      </div>
      {hasImages && <Screenshots entry={entry} large={featured} />}
    </article>
  )
}

function PortfolioView({ portfolio }: { portfolio: PublicPortfolio }) {
  const featured = portfolio.projects.filter((p) => p.featured)
  const others = portfolio.projects.filter((p) => !p.featured)
  const { github, linkedin } = portfolio.links

  return (
    <>
      <header className="grid gap-8 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
        <Avatar name={portfolio.name} url={portfolio.avatarUrl} size="lg" />
        <div className="min-w-0">
          {portfolio.careerPath && <p className="text-sm font-medium text-lavender-ink">{portfolio.careerPath.title}</p>}
          <h1 className="mt-1 text-h2 font-semibold text-balance text-ink">{portfolio.name}</h1>
          {portfolio.headline && <p className="mt-2 text-lede text-pretty text-ink">{portfolio.headline}</p>}
          {portfolio.bio && <p className="mt-4 max-w-[44rem] leading-relaxed whitespace-pre-line text-ink-muted">{portfolio.bio}</p>}
          {(github || linkedin) && (
            <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {github && (
                <a href={github} {...outbound} className="inline-flex items-center gap-2 font-medium text-ink hover:text-accent-ink">
                  <SocialIcon network="github" className="size-4" /> GitHub
                </a>
              )}
              {linkedin && (
                <a href={linkedin} {...outbound} className="inline-flex items-center gap-2 font-medium text-ink hover:text-accent-ink">
                  <SocialIcon network="linkedin" className="size-4" /> LinkedIn
                </a>
              )}
            </p>
          )}
          {portfolio.skills.length > 0 && (
            <p className="mt-5 max-w-[44rem] text-sm text-ink-muted">
              <span className="font-medium text-ink">Skills: </span>
              {portfolio.skills.join(', ')}
            </p>
          )}
        </div>
      </header>

      <section aria-labelledby="work" className="mt-16">
        <h2 id="work" className="text-label font-medium text-ink-muted uppercase">
          Projects
        </h2>
        {portfolio.projects.length === 0 ? (
          <p className="mt-4 border-t border-line pt-6 text-ink-muted">No projects have been shared here yet.</p>
        ) : (
          <div className="mt-4">
            {featured.map((entry) => (
              <ProjectEntry key={entry.id} entry={entry} featured />
            ))}
            {others.map((entry) => (
              <ProjectEntry key={entry.id} entry={entry} featured={false} />
            ))}
          </div>
        )}
      </section>

      <p className="mt-10 border-t border-line pt-6 text-xs leading-relaxed text-ink-muted">
        A portfolio shared on CAIRN. Projects, descriptions and links are written by {portfolio.name}; CAIRN has not reviewed the code or checked the links.
      </p>
    </>
  )
}

/** A learner's public portfolio at /u/:handle. Only exists while its owner keeps it public. */
export function PublicPortfolioPage() {
  const { handle = '' } = useParams()
  const result = useQuery(handle, (signal) => portfolioApi.public(handle, signal))
  const portfolio = result.data?.portfolio
  usePageTitle(portfolio ? `${portfolio.name} · Portfolio` : 'Portfolio')

  if (result.status === 'error' && (result.error.status === 404 || result.error.status === 400))
    return <StatusPage kind="not-found" title="This portfolio isn’t available" description="The address may be wrong, or its owner has made it private." />
  return (
    <Container className="pt-10 pb-20 md:pt-16 md:pb-28">
      {result.status === 'error' ? (
        <LoadError title="This portfolio didn’t load" message={result.error.message} onRetry={result.retry} />
      ) : !portfolio || portfolio.handle !== handle.toLowerCase() ? (
        <div aria-busy className="animate-pulse space-y-4">
          <div className="size-24 rounded-[1.75rem] bg-sunken" />
          <div className="h-10 w-1/2 rounded-lg bg-sunken" />
          <div className="h-4 w-2/3 rounded bg-sunken" />
        </div>
      ) : (
        <PortfolioView portfolio={portfolio} />
      )}
    </Container>
  )
}
