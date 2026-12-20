import { Bell, Flame, Lock, type LucideIcon, MessagesSquare, Rocket, Target, Users } from 'lucide-react'
import { Container, IconTile, Section } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'
import { careerSpaces } from '../data'

const features: Array<{ title: string; detail: string; icon: LucideIcon }> = [
  { title: 'Ask and answer', detail: 'Technical questions without judgement.', icon: MessagesSquare },
  { title: 'Share what you build', detail: 'Projects, milestones and feedback.', icon: Rocket },
  { title: 'Career spaces', detail: 'Communities for every path.', icon: Users },
  { title: 'Private by default', detail: 'You choose what to share.', icon: Lock },
]

const days = [
  { d: 'M', state: 'done' },
  { d: 'T', state: 'done' },
  { d: 'W', state: 'rest' },
  { d: 'T', state: 'done' },
  { d: 'F', state: 'done' },
  { d: 'S', state: 'today' },
  { d: 'S', state: 'next' },
] as const

/** Illustrative accountability widget: weekly goal, streak with rest days, gentle reminder. */
function AccountabilityPreview() {
  const done = 4
  const goal = 5
  const circumference = 2 * Math.PI * 26

  return (
    <div aria-hidden className="space-y-3">
      <div className="rounded-3xl bg-surface p-5 ring-1 ring-line">
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
            <circle cx="32" cy="32" r="26" className="fill-none stroke-white/10" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r="26"
              className="fill-none stroke-lavender"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - done / goal)}
            />
          </svg>
          <div>
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <Target className="size-3.5" /> Weekly goal
            </p>
            <p className="mt-0.5 text-lg font-semibold tracking-[-0.02em]">
              {done} of {goal} sessions
            </p>
            <p className="text-xs text-ink-muted">One more to reach your goal</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs font-medium">
            <Flame className="size-3.5 text-lavender" /> 4-day streak
          </p>
          <p className="text-xs text-ink-muted">Rest days never break it</p>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {days.map((day, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  'flex h-9 w-full items-center justify-center rounded-lg text-[0.625rem] font-medium',
                  day.state === 'done' && 'bg-lavender text-[#142641]',
                  day.state === 'rest' && 'bg-white/10 text-ink-muted',
                  day.state === 'today' && 'ring-2 ring-lavender',
                  day.state === 'next' && 'bg-white/5',
                )}
              >
                {day.state === 'rest' ? 'Rest' : day.state === 'done' ? <Flame className="size-3.5" /> : null}
              </span>
              <span className="text-[0.625rem] text-ink-muted">{day.d}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line sm:ml-10">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender/20 text-lavender-ink">
          <Bell className="size-4" />
        </span>
        <p className="flex-1 text-[0.8125rem] leading-5">
          Got 20 minutes for JavaScript today?
          <span className="block text-xs text-ink-muted">A gentle reminder, at a time you chose.</span>
        </p>
        <span className="hidden rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-[#142641] sm:block">Start</span>
      </div>
    </div>
  )
}

export function Community() {
  return (
    <Section id="community" aria-labelledby="community-title">
      <Container>
        <div className="tone-inverse relative overflow-hidden rounded-[2rem] bg-canvas p-6 text-ink shadow-float sm:p-10 lg:p-14">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-40 -right-40 size-[28rem] rounded-full bg-lavender/15 blur-3xl"
          />
          <div className="relative grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 py-1.5 pr-3.5 pl-2 text-[0.8125rem] font-medium">
                <span className="flex size-5 items-center justify-center rounded-full bg-lavender/25 text-lavender-ink">
                  <Users className="size-3" strokeWidth={2.25} />
                </span>
                Community and accountability
              </span>
              <h2 id="community-title" className="mt-5 text-h2 font-semibold text-balance">
                Learn in good company, at your own pace
              </h2>
              <p className="mt-4 max-w-[34rem] text-lede text-pretty text-ink-muted">
                A supportive developer community organised around career paths, plus goals and streaks that
                encourage you without ever shaming you.
              </p>

              <ul className="mt-9 grid gap-5 sm:grid-cols-2">
                {features.map((f) => (
                  <li key={f.title} className="flex gap-3.5">
                    <IconTile icon={f.icon} size="sm" tone="lavender" />
                    <div>
                      <p className="text-sm font-semibold">{f.title}</p>
                      <p className="mt-0.5 text-[0.8125rem] leading-5 text-ink-muted">{f.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <ul aria-label="Career spaces" className="mt-9 flex flex-wrap gap-1.5">
                {careerSpaces.map((space) => (
                  <li key={space} className="rounded-full bg-white/8 px-3 py-1 text-xs text-ink-muted ring-1 ring-line">
                    {space}
                  </li>
                ))}
              </ul>
            </div>

            <AccountabilityPreview />
          </div>
        </div>
      </Container>
    </Section>
  )
}
