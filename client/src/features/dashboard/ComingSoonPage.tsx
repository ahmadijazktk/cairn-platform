import { ArrowRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { usePageTitle } from '@/lib/usePageTitle'
import { PageShell } from './PageShell'

export type UpcomingFeature = 'practice' | 'projects' | 'community'

interface FeatureCopy {
  title: string
  summary: string
  plans: string[]
  /** Something real the learner can use today instead. */
  meanwhile: (pathSlug: string | null) => { label: string; description: string; to: string }
}

const features: Record<UpcomingFeature, FeatureCopy> = {
  practice: {
    title: 'Practice',
    summary: 'Quizzes and coding exercises to check what you’ve learned and find the gaps.',
    plans: ['Quizzes for each roadmap stage', 'Coding exercises you can run in the browser', 'Results that show where to revise'],
    meanwhile: () => ({
      label: 'Find practice platforms',
      description: 'Hands-on exercise sites, listed in the resources directory.',
      to: `${routes.resources}?type=Practice`,
    }),
  },
  projects: {
    title: 'Projects',
    summary: 'Guided projects that build a portfolio employers can look at.',
    plans: ['Project briefs matched to your level', 'A portfolio page that shows your work', 'Milestones you can share'],
    meanwhile: () => ({
      label: 'Link your GitHub to your profile',
      description: 'Your profile can already point to the code you’ve written.',
      to: `${routes.editProfile}#links`,
    }),
  },
  community: {
    title: 'Community',
    summary: 'Spaces to learn alongside people heading the same way, ask questions and share progress.',
    plans: ['A space for each career path', 'Questions and answers between learners', 'Study groups that keep each other going'],
    meanwhile: () => ({
      label: 'Read why we are building CAIRN',
      description: 'How community fits into Discover, Learn and Connect.',
      to: routes.purpose,
    }),
  },
}

/** An in-app page for a feature that is planned but not built. It says so, and offers something real meanwhile. */
export function ComingSoonPage({ feature }: { feature: UpcomingFeature }) {
  const user = useCurrentUser()
  const copy = features[feature]
  const meanwhile = copy.meanwhile(user.profile.careerPath)
  usePageTitle(copy.title)

  return (
    <PageShell>
      <div className="max-w-[42rem]">
        <Badge icon={Clock3}>Coming in a later release</Badge>
        <h1 className="mt-5 text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">
          {copy.title}
        </h1>
        <p className="mt-3 text-lede text-pretty text-ink-muted">{copy.summary}</p>

        <h2 className="mt-10 text-sm font-semibold text-ink">What it will include</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {copy.plans.map((plan) => (
            <li key={plan} className="flex items-center gap-3 py-3 text-[0.9375rem] text-ink">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-lavender" />
              {plan}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[0.8125rem] text-ink-muted">Nothing here is available yet. We’ll add it to this page when it is.</p>

        <h2 className="mt-10 text-sm font-semibold text-ink">Available now</h2>
        <Link
          to={meanwhile.to}
          className="group mt-3 flex items-center gap-4 rounded-2xl bg-surface p-5 shadow-soft ring-1 ring-line transition-shadow hover:ring-line-strong"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-ink">{meanwhile.label}</span>
            <span className="mt-0.5 block text-sm text-ink-muted">{meanwhile.description}</span>
          </span>
          <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </PageShell>
  )
}
