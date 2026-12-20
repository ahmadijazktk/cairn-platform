import { ArrowRight, Plus, RotateCw, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormAlert } from '@/components/ui/Form'
import { IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { formatLongDate, formatMinutes, greeting, localToday } from '@/lib/dates'
import { usePageTitle } from '@/lib/usePageTitle'
import { CareerDirection } from './CareerDirection'
import { type DashboardData, useDashboard } from './dashboardApi'
import { GoalsDialog } from '@/features/progress/GoalsDialog'
import { MomentumPanel } from './MomentumPanel'
import { RecentNotifications } from './RecentNotifications'
import { LearningRecord } from './LearningRecord'
import { LearningShelf } from './LearningShelf'
import { ProjectPanel } from './ProjectPanel'
import { QuizPanel } from './QuizPanel'
import { LogSessionDialog } from './LogSessionDialog'
import { PageShell } from './PageShell'
import { buildNextSteps } from './recommendations'
import { NextSteps, ProfileSummary } from './SidePanels'
import { GuidancePanel } from './GuidancePanel'
import { WeekPanel } from './WeekPanel'

type OpenDialog = 'log' | 'goals' | null

/** A line that reflects where the learner actually is today. */
function encouragement({ learning }: DashboardData) {
  const { goals, todayMinutes, totals } = learning
  if (goals.dailyMinutes && todayMinutes >= goals.dailyMinutes) {
    return `You’ve met today’s goal with ${formatMinutes(todayMinutes)} logged. Rest is part of the plan too.`
  }
  if (todayMinutes > 0) return `${formatMinutes(todayMinutes)} logged today. Every step forward counts.`
  if (totals.sessions === 0) return 'Every step forward counts. One focused session is a good place to start.'
  return 'Every step forward counts. Let’s keep building your future.'
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading your dashboard" className="animate-pulse">
      <div className="h-4 w-40 rounded bg-sunken" />
      <div className="mt-4 h-9 w-72 max-w-full rounded-lg bg-sunken" />
      <div className="mt-3 h-4 w-96 max-w-full rounded bg-sunken" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <div className="h-72 rounded-3xl bg-sunken" />
          <div className="h-64 rounded-3xl bg-sunken" />
        </div>
        <div className="h-80 rounded-3xl bg-sunken" />
      </div>
    </div>
  )
}

function DashboardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center px-6 py-16 text-center">
      <IconTile icon={WifiOff} tone="neutral" size="lg" />
      <h1 className="mt-5 text-h3 font-semibold text-ink">Your dashboard couldn’t load</h1>
      <p className="mt-2 max-w-[28rem] text-[0.9375rem] text-ink-muted">{message}</p>
      <Button variant="secondary" className="mt-6" onClick={onRetry}>
        <RotateCw aria-hidden />
        Try again
      </Button>
    </div>
  )
}

export function DashboardPage() {
  usePageTitle('Dashboard')
  const { status, data, error, reload, retry } = useDashboard()
  const [dialog, setDialog] = useState<OpenDialog>(null)

  if (status === 'loading') {
    return (
      <PageShell>
        <DashboardSkeleton />
      </PageShell>
    )
  }
  if (!data) {
    return (
      <PageShell>
        <DashboardError message={error ?? 'Please try again.'} onRetry={retry} />
      </PageShell>
    )
  }

  const { user, learning, career: path, roadmap } = data
  const firstName = user.profile.fullName.split(' ')[0]
  const steps = buildNextSteps(data)
  const topicSuggestions = path
    ? [...(roadmap?.upNext.map((topic) => topic.title) ?? []), ...path.technologies.flatMap((group) => group.items)]
    : []

  return (
    <PageShell>
      {status === 'error' && (
        <FormAlert tone="error" title="Couldn’t refresh your dashboard" className="mb-6">
          {error} What you see may be out of date.{' '}
          <button type="button" onClick={retry} className="font-medium text-ink underline underline-offset-4">
            Try again
          </button>
        </FormAlert>
      )}

      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-ink-muted">{formatLongDate(localToday())}</p>
          <h1 className="mt-2 text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">
            {greeting()}, {firstName}.
          </h1>
          <p className="mt-2 max-w-[38rem] text-[0.9375rem] leading-relaxed text-ink-muted md:text-base">
            {encouragement(data)}
          </p>
        </div>
        {path ? (
          <Button onClick={() => setDialog('log')} className="self-start md:self-auto">
            <Plus aria-hidden />
            Log study session
          </Button>
        ) : (
          <ButtonLink to={routes.paths} className="self-start md:self-auto">
            Choose a career direction
            <ArrowRight aria-hidden />
          </ButtonLink>
        )}
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          <MomentumPanel data={data.accountability} onEditGoals={() => setDialog('goals')} />
          <WeekPanel learning={learning} onLog={() => setDialog('log')} onEditGoals={() => setDialog('goals')} />
          <CareerDirection career={path} roadmap={roadmap} />
          <LearningShelf courses={data.courses} saved={data.saved} />
          <ProjectPanel projects={data.projects} careerTitle={path?.title ?? null} />
          <QuizPanel quizzes={data.quizzes} />
          <LearningRecord learning={learning} onLog={() => setDialog('log')} onChanged={reload} />
        </div>
        <aside className="min-w-0 space-y-8" aria-label="Your profile and next steps">
          <ProfileSummary user={user} careerTitle={path?.title ?? null} />
          <RecentNotifications items={data.notifications.recent} />
          <GuidancePanel discovery={data.discovery} roadmap={roadmap} />
          <NextSteps steps={steps} onDialog={setDialog} />
        </aside>
      </div>

      {dialog === 'log' && (
        <LogSessionDialog open onClose={() => setDialog(null)} onLogged={reload} suggestions={topicSuggestions} />
      )}
      {dialog === 'goals' && (
        <GoalsDialog open onClose={() => setDialog(null)} onSaved={reload} goals={learning.goals} />
      )}
    </PageShell>
  )
}
