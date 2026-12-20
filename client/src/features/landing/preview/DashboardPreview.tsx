import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  CodeXml,
  Compass,
  Ellipsis,
  Flame,
  FolderGit2,
  House,
  type LucideIcon,
  Map as MapIcon,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { CairnMark } from '@/components/brand/Logo'
import { ProgressBar } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'

/*
 * A static, illustrative preview of the planned learner dashboard. It is marked as
 * a preview with sample data in its caption and is hidden from assistive tech as
 * a whole, since none of it is interactive.
 */

const sidebarItems: Array<{ label: string; icon: LucideIcon; active?: boolean }> = [
  { label: 'Home', icon: House, active: true },
  { label: 'Discover', icon: Compass },
  { label: 'Roadmap', icon: MapIcon },
  { label: 'Learn', icon: BookOpen },
  { label: 'Practice', icon: CodeXml },
  { label: 'Community', icon: Users },
  { label: 'Settings', icon: Settings },
]

const stats: Array<{ label: string; value: string; unit: string; icon: LucideIcon }> = [
  { label: 'Lessons done', value: '24', unit: '/ 40', icon: CircleCheck },
  { label: 'Learning streak', value: '12', unit: 'days', icon: Flame },
  { label: 'Quiz average', value: '86', unit: '%', icon: Trophy },
]

const week = [
  { day: 'M', date: 14 },
  { day: 'T', date: 15 },
  { day: 'W', date: 16 },
  { day: 'T', date: 17 },
  { day: 'F', date: 18 },
  { day: 'S', date: 19 },
  { day: 'S', date: 20, today: true },
]

const checklist = [
  { label: 'Read: state and props', done: true },
  { label: 'Quiz: React basics', done: true },
  { label: 'Practice: build a counter', done: false },
  { label: 'Share your progress', done: false },
]

function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-2xl bg-surface p-4 shadow-soft ring-1 ring-line', className)}>{children}</div>
}

function Sidebar() {
  return (
    <aside className="hidden flex-col border-r border-line bg-surface/60 p-4 lg:flex">
      <div className="flex items-center gap-2 px-2 pt-1">
        <CairnMark className="h-4" />
        <span className="text-[0.9375rem] font-semibold tracking-[-0.04em]">cairn</span>
      </div>
      <ul className="mt-7 space-y-1">
        {sidebarItems.map(({ label, icon: Icon, active }) => (
          <li
            key={label}
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem]',
              active ? 'bg-surface font-medium text-ink shadow-soft ring-1 ring-line' : 'text-ink-muted',
            )}
          >
            <Icon className="size-4" strokeWidth={1.85} />
            {label}
          </li>
        ))}
      </ul>
      <div className="mt-auto rounded-2xl bg-[#142641] p-4 text-center text-white">
        <span className="mx-auto flex size-9 items-center justify-center rounded-full bg-lavender/25 text-[#cdbde5]">
          <Sparkles className="size-4" strokeWidth={2} />
        </span>
        <p className="mt-3 text-[0.8125rem] font-semibold">Stuck on a concept?</p>
        <p className="mt-1 text-[0.6875rem] leading-4 text-white/65">Your learning assistant explains it simply.</p>
        <span className="mt-3 block rounded-lg bg-white py-1.5 text-[0.75rem] font-medium text-[#142641]">
          Ask CAIRN
        </span>
      </div>
    </aside>
  )
}

function LearningChart() {
  // Smooth curve through daily minutes, drawn in a 280 × 90 box.
  return (
    <svg viewBox="0 0 280 96" className="h-24 w-full" preserveAspectRatio="none">
      {[20, 48, 76].map((y) => (
        <line key={y} x1="0" x2="280" y1={y} y2={y} className="stroke-line" strokeDasharray="3 4" />
      ))}
      <path
        d="M4 70 C28 70 36 46 64 46 S102 78 128 66 S166 18 192 22 S236 62 276 40"
        className="fill-none stroke-ink"
        strokeWidth="2.25"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function MainColumn() {
  return (
    <div className="min-w-0 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-lg font-semibold tracking-[-0.02em] text-ink">Welcome back, Sara</p>
          <p className="mt-0.5 text-[0.8125rem] text-ink-muted">Frontend Development · Stage 2 of 6</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden size-8 items-center justify-center rounded-full bg-surface text-ink-muted ring-1 ring-line sm:flex">
            <Search className="size-3.5" />
          </span>
          <span className="relative flex size-8 items-center justify-center rounded-full bg-surface text-ink-muted ring-1 ring-line">
            <Bell className="size-3.5" />
            <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-lavender" />
          </span>
          <span className="flex size-8 items-center justify-center rounded-full bg-lavender/25 text-[0.6875rem] font-semibold text-lavender-ink">
            SA
          </span>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-[0.9375rem] font-semibold text-ink">This week</p>
        <div className="flex gap-1 text-ink-muted">
          <ChevronLeft className="size-4" />
          <ChevronRight className="size-4" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map(({ label, value, unit, icon: Icon }) => (
          <Card key={label} className="p-3 sm:p-3.5">
            <div className="flex items-start gap-1.5 text-[0.6875rem] leading-4 text-ink-muted sm:items-center sm:text-[0.75rem]">
              <Icon className="size-3.5 shrink-0 text-accent-ink" strokeWidth={2} />
              <span>{label}</span>
            </div>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="text-xl font-semibold tracking-[-0.03em] text-ink sm:text-2xl">{value}</span>
              <span className="text-[0.6875rem] text-ink-muted">{unit}</span>
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-[0.8125rem] font-semibold text-ink">Learning time</p>
            <span className="flex items-center gap-1 text-[0.6875rem] text-ink-muted">
              This week <ChevronDown className="size-3" />
            </span>
          </div>
          <div className="relative mt-3">
            <LearningChart />
            <span className="absolute top-[2%] left-[68.5%] -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 text-[0.625rem] font-medium whitespace-nowrap text-canvas">
              48 min
            </span>
            <span className="absolute top-[22%] left-[68.5%] size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface" />
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-[0.625rem] text-ink-muted">
            {week.map((d) => (
              <span key={d.date}>{d.day}</span>
            ))}
          </div>
        </Card>

        <Card className="hidden flex-col items-center justify-center text-center sm:flex">
          <span className="size-9 rounded-full bg-[radial-gradient(circle_at_30%_30%,#c8b7e1,#6575a5_60%,#142641)]" />
          <p className="mt-3 text-[0.8125rem] font-semibold text-ink">CAIRN Assistant</p>
          <p className="mt-1 text-[0.6875rem] leading-4 text-ink-muted">Confused by closures?</p>
          <span className="mt-3 rounded-lg bg-accent px-3 py-1.5 text-[0.6875rem] font-medium text-white">
            Explain it
          </span>
        </Card>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-[0.9375rem] font-semibold text-ink">Up next</p>
        <div className="flex gap-1 text-ink-muted">
          <ChevronLeft className="size-4" />
          <ChevronRight className="size-4" />
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <UpNextCard
          icon={CodeXml}
          visual="bg-[linear-gradient(135deg,#142641,#3c4c78_55%,#6575a5)]"
          title="Async JavaScript and promises"
          meta="Lesson · Stage 2"
          progress={62}
          time="25 min left"
          tag="In progress"
          tagClass="bg-accent/12 text-accent-ink"
        />
        <UpNextCard
          icon={FolderGit2}
          visual="bg-[linear-gradient(135deg,#9b80c8,#c8b7e1_50%,#e9e1f3)]"
          iconClass="text-[#142641]"
          title="Build a personal portfolio"
          meta="Project · Beginner"
          progress={38}
          time="3 tasks left"
          tag="Project"
          tagClass="bg-lavender/20 text-lavender-ink"
          className="hidden sm:block"
        />
      </div>
    </div>
  )
}

interface UpNextCardProps {
  icon: LucideIcon
  visual: string
  iconClass?: string
  title: string
  meta: string
  progress: number
  time: string
  tag: string
  tagClass: string
  className?: string
}

function UpNextCard({ icon: Icon, visual, iconClass, title, meta, progress, time, tag, tagClass, className }: UpNextCardProps) {
  return (
    <Card className={cn('p-3', className)}>
      <div className={cn('relative flex h-24 items-center justify-center overflow-hidden rounded-xl', visual)}>
        <span className="absolute -right-6 -bottom-8 size-28 rounded-full bg-white/10" />
        <span className="absolute -top-10 -left-6 size-24 rounded-full bg-white/10" />
        <Icon className={cn('relative size-8 text-white', iconClass)} strokeWidth={1.6} />
      </div>
      <div className="px-1 pt-3 pb-1">
        <p className="text-[0.8125rem] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[0.6875rem] text-ink-muted">{meta}</p>
        <div className="mt-3 flex items-center justify-between text-[0.6875rem]">
          <span className="text-ink-muted">Progress</span>
          <span className="font-semibold text-ink">{progress}%</span>
        </div>
        <ProgressBar value={progress} className="mt-1.5" />
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-1 text-[0.6875rem] text-ink-muted">
            <Clock className="size-3" />
            {time}
          </span>
          <span className={cn('rounded-md px-2 py-0.5 text-[0.625rem] font-medium', tagClass)}>{tag}</span>
        </div>
      </div>
    </Card>
  )
}

function RightColumn() {
  return (
    <aside className="hidden space-y-3 border-l border-line bg-surface/60 p-4 md:block">
      <Card className="p-3.5">
        <div className="flex items-center justify-between text-ink-muted">
          <ChevronLeft className="size-3.5" />
          <p className="text-[0.75rem] font-semibold text-ink">December 2026</p>
          <ChevronRight className="size-3.5" />
        </div>
        <div className="mt-3 grid grid-cols-7 gap-y-2 text-center text-[0.625rem]">
          {week.map((d) => (
            <span key={`d-${d.date}`} className="text-ink-muted">
              {d.day}
            </span>
          ))}
          {week.map((d) => (
            <span key={d.date} className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-[0.6875rem]',
                  d.today ? 'bg-ink font-semibold text-canvas' : 'text-ink',
                )}
              >
                {d.date}
              </span>
              <span className={cn('size-1 rounded-full', d.date !== 17 ? 'bg-lavender' : 'bg-transparent')} />
            </span>
          ))}
        </div>
      </Card>

      <Card className="p-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[0.8125rem] font-semibold text-ink">Today’s goal</p>
          <Ellipsis className="size-4 text-ink-muted" />
        </div>
        <div className="relative mt-3 flex h-24 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(160deg,#d3dbea,#eceef2_45%,#e9e1f3)] dark:bg-[linear-gradient(160deg,#1c2943,#151f31_50%,#2a2440)]">
          <span className="absolute -bottom-10 left-1/2 h-20 w-56 -translate-x-1/2 rounded-[50%] bg-white/60 dark:bg-white/5" />
          <CairnMark className="relative h-10" />
        </div>
        <p className="mt-3 text-[0.8125rem] font-semibold text-ink">Finish: React state and props</p>
        <p className="mt-0.5 text-[0.6875rem] text-ink-muted">Roadmap · Stage 2</p>
        <div className="mt-3 flex items-center justify-between text-[0.6875rem]">
          <span className="text-ink-muted">Progress</span>
          <span className="font-semibold text-ink">50%</span>
        </div>
        <ProgressBar value={50} className="mt-1.5" />

        <p className="mt-4 text-[0.75rem] font-semibold text-ink">Checklist</p>
        <ul className="mt-2 space-y-2">
          {checklist.map((item, i) => (
            <li key={item.label} className="flex items-center gap-2 text-[0.6875rem]">
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-md text-[0.625rem] font-semibold',
                  item.done ? 'bg-ink text-canvas' : 'bg-sunken text-ink-muted',
                )}
              >
                {item.done ? <CircleCheck className="size-3" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={cn(item.done ? 'text-ink-muted line-through' : 'text-ink')}>{item.label}</span>
            </li>
          ))}
        </ul>
        <span className="mt-4 block rounded-lg bg-ink py-2 text-center text-[0.75rem] font-medium text-canvas">
          Continue learning
        </span>
      </Card>
    </aside>
  )
}

export function DashboardPreview() {
  return (
    <figure className="mx-auto max-w-[68rem]">
      <div className="rounded-[1.75rem] bg-surface/50 p-1.5 shadow-float ring-1 ring-line backdrop-blur sm:rounded-[2rem] sm:p-2.5">
        <div
          aria-hidden
          className="grid overflow-hidden rounded-[1.375rem] bg-canvas ring-1 ring-line select-none sm:rounded-[1.5rem] md:grid-cols-[1fr_15rem] lg:grid-cols-[12.5rem_1fr_16rem]"
        >
          <Sidebar />
          <MainColumn />
          <RightColumn />
        </div>
      </div>
      <figcaption className="mt-4 text-center text-xs text-ink-muted">
        A preview of the CAIRN learner dashboard, shown with sample data.
      </figcaption>
    </figure>
  )
}
