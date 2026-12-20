import { ChevronRight, PartyPopper } from 'lucide-react'
import { Link } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { routes } from '@/config/site'
import { experienceLabel } from '@/features/auth/profileOptions'
import type { User } from '@/features/auth/types'
import { profileChecklist } from '@/features/profile/profileChecklist'
import type { NextStep } from './recommendations'

const SKILLS_SHOWN = 6

export function ProfileSummary({ user, careerTitle }: { user: User; careerTitle: string | null }) {
  const { profile } = user
  const level = experienceLabel(profile.experienceLevel)
  const checklist = profileChecklist(user)
  const done = checklist.filter((item) => item.done).length

  return (
    <section aria-labelledby="profile-summary-title" className="card p-6">
      <div className="flex items-center gap-4">
        <Avatar name={profile.fullName} url={profile.avatarUrl} size="md" />
        <div className="min-w-0">
          <h2 id="profile-summary-title" className="truncate font-semibold text-ink">
            {profile.fullName}
          </h2>
          <p className="truncate text-sm text-ink-muted">{level ?? 'Experience level not set'}</p>
        </div>
      </div>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-muted">Career path</dt>
          <dd className="text-right font-medium text-ink">{careerTitle ?? 'Not chosen'}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Skills</dt>
          <dd className="mt-2">
            {profile.skills.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {profile.skills.slice(0, SKILLS_SHOWN).map((skill) => (
                  <li key={skill} className="rounded-md bg-sunken px-2 py-0.5 text-xs font-medium text-ink">
                    {skill}
                  </li>
                ))}
                {profile.skills.length > SKILLS_SHOWN && (
                  <li className="px-1 py-0.5 text-xs text-ink-muted">+{profile.skills.length - SKILLS_SHOWN} more</li>
                )}
              </ul>
            ) : (
              <span className="text-ink-muted">None added yet</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-line pt-5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-ink-muted">Profile complete</span>
          <span className="font-medium text-ink tabular-nums">
            {done} of {checklist.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Profile completeness"
          aria-valuemin={0}
          aria-valuemax={checklist.length}
          aria-valuenow={done}
          className="mt-2 flex gap-1"
        >
          {checklist.map((item) => (
            <span key={item.label} className={`h-1.5 flex-1 rounded-full ${item.done ? 'bg-ink' : 'bg-sunken'}`} />
          ))}
        </div>
        <Link to={routes.editProfile} className="mt-4 inline-flex text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Edit profile
        </Link>
      </div>
    </section>
  )
}

interface NextStepsProps {
  steps: NextStep[]
  onDialog: (dialog: 'log' | 'goals') => void
}

const rowClass =
  'group flex w-full items-start gap-3 rounded-xl p-3 -mx-3 text-left transition-colors hover:bg-ink/[0.04]'

export function NextSteps({ steps, onDialog }: NextStepsProps) {
  return (
    <section aria-labelledby="next-steps-title">
      <h2 id="next-steps-title" className="text-h3 font-semibold text-ink">
        Next steps
      </h2>
      {steps.length === 0 ? (
        <div className="mt-4 flex gap-3 text-sm leading-relaxed text-ink-muted">
          <PartyPopper aria-hidden className="mt-0.5 size-5 shrink-0 text-lavender-ink" strokeWidth={1.85} />
          You’re set up: a direction, goals, a complete profile and sessions logged. Keep a steady rhythm. New steps will
          appear as CAIRN grows.
        </div>
      ) : (
        <ol className="mt-3">
          {steps.map((step) => {
            const Icon = step.icon
            const content = (
              <>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sunken text-ink">
                  <Icon aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">{step.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-muted">{step.description}</span>
                </span>
                <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
              </>
            )
            return (
              <li key={step.id}>
                {step.action.kind === 'link' ? (
                  <Link to={step.action.to} className={rowClass}>
                    {content}
                  </Link>
                ) : (
                  <button type="button" onClick={() => onDialog((step.action as { dialog: 'log' | 'goals' }).dialog)} className={rowClass}>
                    {content}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
