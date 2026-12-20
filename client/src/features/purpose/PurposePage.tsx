import {
  Accessibility,
  BookOpen,
  Compass,
  Footprints,
  HandHeart,
  Heart,
  Lock,
  type LucideIcon,
  RefreshCw,
  Sprout,
  Users,
} from 'lucide-react'
import { CairnMark } from '@/components/brand/Logo'
import { ArrowLink } from '@/components/ui/ArrowLink'
import { Container, IconTile, Section } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { routes } from '@/config/site'
import { FinalCta } from '@/features/landing/sections/FinalCta'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'

type Status = 'Available now' | 'In progress' | 'Planned'

interface Stage {
  name: string
  icon: LucideIcon
  question: string
  description: string
  items: Array<{ label: string; status: Status; to?: string }>
}

const stages: Stage[] = [
  {
    name: 'Discover',
    icon: Compass,
    question: 'Where do I fit?',
    description:
      'Before anyone can learn well, they need a direction worth learning towards. Discover helps you understand the options honestly and see which ones suit the way you think.',
    items: [
      { label: 'Career path guides and roadmaps', status: 'Available now', to: routes.paths },
      { label: 'Career discovery assessment', status: 'Available now', to: routes.assessment },
    ],
  },
  {
    name: 'Learn',
    icon: BookOpen,
    question: 'What do I do next?',
    description:
      'A direction becomes a route: clear stages, the best free resources, and practice that proves you are improving. Always one obvious next step, never a wall of tabs.',
    items: [
      { label: 'Step-by-step roadmaps with saved progress', status: 'Available now', to: routes.paths },
      { label: 'Resource library linked to every roadmap topic', status: 'Available now', to: routes.resources },
      { label: 'Courses you can follow lesson by lesson', status: 'Available now', to: routes.coursesCatalog },
      { label: 'Quizzes with explanations for every answer', status: 'Available now', to: routes.quizzes },
      { label: 'Practical projects and a shareable portfolio', status: 'Available now', to: routes.projectsCatalog },
      { label: 'Coding practice in the browser', status: 'In progress' },
    ],
  },
  {
    name: 'Connect',
    icon: Users,
    question: 'Who is walking with me?',
    description:
      'Learning alone is where most people stop. Connect is a place to ask questions, share what you build and keep going with people on the same path.',
    items: [{ label: 'Career spaces, discussions and project sharing', status: 'Available now', to: routes.community }],
  },
]

const principles: Array<{ title: string; detail: string; icon: LucideIcon }> = [
  {
    title: 'Honest over impressive',
    detail:
      'We say how long things really take and what each career is really like. No guaranteed jobs, no invented numbers.',
    icon: Heart,
  },
  {
    title: 'Free where it matters',
    detail: 'Exploring careers and finding resources should never sit behind a paywall.',
    icon: HandHeart,
  },
  {
    title: 'Your pace, your life',
    detail: 'Plans fit around work, study and family. Rest days are part of the plan, not a broken streak.',
    icon: RefreshCw,
  },
  {
    title: 'Built for everyone',
    detail: 'Accessible by design, readable on any device, and welcoming to people from every background.',
    icon: Accessibility,
  },
  {
    title: 'Your data is yours',
    detail: 'We collect only what helps you learn. Nothing is shared publicly unless you choose to share it.',
    icon: Lock,
  },
]

const audiences = [
  { title: 'Students', detail: 'deciding what to specialise in, and wanting to know what the jobs are actually like.' },
  { title: 'Career changers', detail: 'bringing experience from another field and looking for a realistic way in.' },
  { title: 'Self-taught learners', detail: 'tired of scattered tutorials and ready for a structured route.' },
  { title: 'Returners', detail: 'coming back after time away and catching up with what has changed.' },
]

const statusStyles: Record<Status, string> = {
  'Available now': 'bg-accent/12 text-accent-ink',
  'In progress': 'bg-lavender/18 text-lavender-ink',
  Planned: 'bg-sunken text-ink-muted',
}

/** A trail of three cairns climbing a hillside: the visual for the name story. */
function TrailIllustration() {
  return (
    <div
      aria-hidden
      className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-[linear-gradient(180deg,var(--sky-top),var(--sky-mid)_55%,var(--canvas))] ring-1 ring-line"
    >
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(120%_100%_at_50%_100%,var(--surface),transparent_70%)] opacity-70" />
      <svg viewBox="0 0 400 300" className="absolute inset-0 size-full" fill="none">
        <path d="M0 262C90 250 130 212 200 196S320 150 400 112V300H0Z" className="fill-surface/50" />
        <path
          d="M34 258C110 246 150 214 208 198S318 156 372 120"
          className="stroke-ink/35"
          strokeWidth="2"
          strokeDasharray="2 7"
          strokeLinecap="round"
        />
      </svg>
      <CairnMark className="absolute bottom-[10%] left-[8%] h-[13%]" />
      <CairnMark className="absolute bottom-[29%] left-[44%] h-[17%]" />
      <CairnMark className="absolute right-[6%] bottom-[52%] h-[22%]" />
      <span className="absolute bottom-[4%] left-[8%] text-xs font-medium text-ink-muted">Discover</span>
      <span className="absolute bottom-[22%] left-[44%] text-xs font-medium text-ink-muted">Learn</span>
      <span className="absolute right-[6%] bottom-[46%] text-xs font-medium text-ink-muted">Connect</span>
    </div>
  )
}

export function PurposePage() {
  usePageTitle('Our purpose')

  return (
    <>
      <PageHeader
        align="center"
        badge="Our purpose"
        badgeIcon={Footprints}
        title="No one should find their way into tech alone"
        description="CAIRN exists to make the route into a technology career clear, honest and shared, from the first question to the first job and beyond."
      />

      <Section aria-labelledby="name-title" className="pt-4 md:pt-8">
        <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <TrailIllustration />
          <div>
            <p className="text-label font-medium text-ink-muted uppercase">Why we are called CAIRN</p>
            <h2 id="name-title" className="mt-4 text-h2 font-semibold text-balance text-ink">
              A small stack of stones that says: this way
            </h2>
            <div className="mt-6 space-y-4 text-[1.0625rem] leading-relaxed text-pretty text-ink-muted">
              <p>
                On mountain trails where the path is hard to see, walkers build cairns: small piles of stones that
                mark the way. Each one is placed by someone who passed before, for whoever comes next.
              </p>
              <p>
                That is the idea behind everything we build. The route into tech can feel unmarked, with endless
                courses, conflicting advice and no sense of where you are. CAIRN puts down the markers, so you
                always know the next step and that others have walked it too.
              </p>
            </div>
          </div>
        </Container>
      </Section>

      <Section aria-labelledby="mission-title" className="bg-surface/60 dark:bg-surface/30">
        <Container>
          <h2 id="mission-title" className="sr-only">
            Mission and vision
          </h2>
          <div className="grid gap-12 md:grid-cols-2 md:gap-0">
            <div className="md:pr-12 lg:pr-16">
              <IconTile icon={Footprints} tone="ink" />
              <p className="mt-6 text-label font-medium text-ink-muted uppercase">Our mission</p>
              <p className="mt-3 text-[1.625rem] leading-snug font-semibold tracking-[-0.03em] text-balance text-ink">
                To help anyone discover the right technology career, learn it with a clear plan, and grow with
                others who are on the same path.
              </p>
            </div>
            <div className="border-line md:border-l md:pl-12 lg:pl-16">
              <IconTile icon={Sprout} tone="lavender" />
              <p className="mt-6 text-label font-medium text-ink-muted uppercase">Our vision</p>
              <p className="mt-3 text-[1.625rem] leading-snug font-semibold tracking-[-0.03em] text-balance text-ink">
                A world where your starting point does not decide how far you can go, and a career in tech is open
                to anyone willing to walk towards it.
              </p>
            </div>
          </div>
        </Container>
      </Section>

      <Section aria-labelledby="philosophy-title">
        <Container>
          <div className="max-w-[40rem]">
            <p className="text-label font-medium text-ink-muted uppercase">How CAIRN works</p>
            <h2 id="philosophy-title" className="mt-4 text-h2 font-semibold text-balance text-ink">
              Discover, then learn, then connect
            </h2>
            <p className="mt-4 text-lede text-pretty text-ink-muted">
              Three stages, in the order people actually need them. We are building them one at a time and will
              always be clear about what is ready.
            </p>
          </div>

          <ol className="mt-14">
            {stages.map((stage, i) => {
              const last = i === stages.length - 1
              return (
                <li
                  key={stage.name}
                  className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-5 pb-14 last:pb-0 md:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,22rem)] md:gap-x-10"
                >
                  {!last && (
                    <span
                      aria-hidden
                      className="absolute top-16 bottom-2 left-7 w-0 -translate-x-1/2 border-l-2 border-dashed border-line-strong"
                    />
                  )}
                  <IconTile icon={stage.icon} tone={i === 0 ? 'ink' : i === 1 ? 'accent' : 'lavender'} size="lg" />
                  <div className="pt-1">
                    <p className="text-sm font-medium text-ink-muted">
                      Step {i + 1} · {stage.question}
                    </p>
                    <h3 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-[-0.035em] text-ink">
                      {stage.name}
                    </h3>
                    <p className="mt-3 max-w-[34rem] text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">
                      {stage.description}
                    </p>
                  </div>
                  <ul className="col-start-2 mt-5 space-y-2 md:col-start-3 md:mt-1">
                    {stage.items.map((item) => (
                      <li
                        key={item.label}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line"
                      >
                        {item.to && item.status !== 'Planned' ? (
                          <ArrowLink to={item.to}>{item.label}</ArrowLink>
                        ) : (
                          <span className="text-sm font-medium text-ink">{item.label}</span>
                        )}
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                            statusStyles[item.status],
                          )}
                        >
                          {item.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ol>
        </Container>
      </Section>

      <Section aria-labelledby="principles-title" className="pt-0 md:pt-0">
        <Container>
          <div className="grid gap-10 border-t border-line pt-16 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-16 md:pt-20">
            <div>
              <p className="text-label font-medium text-ink-muted uppercase">What we stand for</p>
              <h2 id="principles-title" className="mt-4 text-[2rem] leading-tight font-semibold tracking-[-0.035em] text-ink">
                The principles we build by
              </h2>
            </div>
            <ul className="divide-y divide-line">
              {principles.map(({ title, detail, icon }) => (
                <li key={title} className="flex gap-5 py-5 first:pt-0 last:pb-0">
                  <IconTile icon={icon} tone="neutral" size="sm" className="mt-0.5" />
                  <div className="grid flex-1 gap-1 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
                    <h3 className="font-semibold tracking-[-0.015em] text-ink">{title}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      <Section aria-labelledby="audience-title" className="pt-0 md:pt-0">
        <Container>
          <div className="tone-inverse rounded-[2rem] bg-canvas p-8 text-ink sm:p-10 md:p-14">
            <p className="text-label font-medium text-ink-muted uppercase">Who CAIRN is for</p>
            <h2 id="audience-title" className="mt-4 max-w-[22ch] text-h2 font-semibold text-balance">
              Anyone standing at the start of the trail
            </h2>
            <ul className="mt-10 grid gap-x-10 gap-y-6 md:grid-cols-2">
              {audiences.map((audience) => (
                <li key={audience.title} className="border-t border-line pt-5">
                  <p className="text-[1.0625rem] leading-relaxed text-pretty text-ink-muted">
                    <span className="font-semibold text-ink">{audience.title}</span> {audience.detail}
                  </p>
                </li>
              ))}
            </ul>
            <ArrowLink to={routes.paths} className="mt-10 text-ink">
              Start by exploring the career paths
            </ArrowLink>
          </div>
        </Container>
      </Section>

      <FinalCta secondary={{ to: routes.resources, label: 'Browse resources' }} />
    </>
  )
}
