import { ArrowLeft, Hammer, SearchX } from 'lucide-react'
import { CairnAppIcon } from '@/components/brand/Logo'
import { ButtonLink } from '@/components/ui/Button'
import { Badge, Container } from '@/components/ui/Layout'
import { usePageTitle } from '@/lib/usePageTitle'

interface StatusPageProps {
  kind: 'planned' | 'not-found'
  title: string
  description: string
}

/** Shared layout for pages that are not available: planned pages and 404. */
export function StatusPage({ kind, title, description }: StatusPageProps) {
  usePageTitle(title)

  return (
    <Container className="flex flex-col items-center py-24 text-center md:py-32">
      <CairnAppIcon className="size-16 shadow-float" />
      <Badge icon={kind === 'planned' ? Hammer : SearchX} className="mt-10">
        {kind === 'planned' ? 'In progress' : 'Page not found'}
      </Badge>
      <h1 className="mt-5 max-w-[20ch] text-h2 font-semibold text-balance text-ink">{title}</h1>
      <p className="mt-4 max-w-[34rem] text-lede text-pretty text-ink-muted">{description}</p>
      <ButtonLink to="/" variant="secondary" className="mt-10">
        <ArrowLeft aria-hidden />
        Back to the overview
      </ButtonLink>
    </Container>
  )
}

export function PlannedPage({ title, description }: { title: string; description: string }) {
  return <StatusPage kind="planned" title={title} description={description} />
}

export function NotFoundPage() {
  return (
    <StatusPage
      kind="not-found"
      title="This trail doesn’t lead anywhere"
      description="The page you were looking for doesn’t exist or has moved."
    />
  )
}
