import { ArrowRight, CalendarDays, Mail, PenLine } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { SocialIcon, type SocialNetwork } from '@/components/brand/SocialIcons'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/Button'
import { DifficultyMeter } from '@/components/ui/Feedback'
import { FormAlert } from '@/components/ui/Form'
import { IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { experienceLabel, interestAreas } from '@/features/auth/profileOptions'
import { useCareerSummary } from '@/features/careers/careersApi'
import { careerIcon, fieldTones, getField } from '@/features/careers/taxonomy'
import { useProgressSummaries } from '@/features/careers/useProgressSummaries'
import { usePageTitle } from '@/lib/usePageTitle'
import { PageShell } from '@/features/dashboard/PageShell'
import { profileChecklist } from './profileChecklist'

export interface ProfileNotice {
  notice?: string
}

const memberSince = (iso: string) =>
  new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(iso))

function Panel({ title, edit, children }: { title: string; edit: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="card p-6 md:p-7">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-h3 font-semibold text-ink">{title}</h2>
        <Link
          to={`${routes.editProfile}#${edit}`}
          className="rounded-sm text-sm text-ink-muted transition-colors hover:text-ink"
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          Edit
        </Link>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** One part of the merged "about" card, separated from the next by a divider. */
function Row({ title, edit, children }: { title: string; edit: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="grid gap-3 p-6 md:grid-cols-[11rem_minmax(0,1fr)_auto] md:gap-6 md:p-7">
      <h2 className="text-[0.9375rem] font-semibold text-ink">{title}</h2>
      <div className="min-w-0">{children}</div>
      <Link
        to={`${routes.editProfile}#${edit}`}
        className="hidden self-start rounded-sm text-sm text-ink-muted transition-colors hover:text-ink md:block"
        aria-label={`Edit ${title.toLowerCase()}`}
      >
        Edit
      </Link>
    </section>
  )
}

function Missing({ children }: { children: ReactNode }) {
  return <p className="text-[0.9375rem] text-ink-muted italic">{children}</p>
}

function ExternalProfileLink({ href, network, label }: { href: string; network: SocialNetwork; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer me"
      className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-sunken"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink">
        <SocialIcon network={network} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block truncate text-[0.8125rem] text-ink-muted">{href.replace(/^https:\/\/(www\.)?/, '')}</span>
      </span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

function OtherRoadmapTitle({ slug }: { slug: string }) {
  const { career } = useCareerSummary(slug)
  return <span>{career?.title ?? slug}</span>
}

export function ProfilePage() {
  const user = useCurrentUser()
  const location = useLocation()
  const notice = (location.state as ProfileNotice | null)?.notice
  usePageTitle('Your profile')

  const { profile } = user
  const { career: path, status: careerStatus } = useCareerSummary(profile.careerPath)
  const progress = useProgressSummaries(profile.careerPath ?? 'none')
  const roadmap = progress.data?.find((item) => item.careerSlug === path?.slug) ?? null
  const otherRoadmaps = progress.data?.filter((item) => !item.isPrimary && item.overall.completed > 0) ?? []
  const level = experienceLabel(profile.experienceLevel)
  const checklist = profileChecklist(user)
  const remaining = checklist.filter((item) => !item.done)
  const interestLabels = interestAreas.filter((area) => profile.interests.includes(area.value))

  return (
    <PageShell>
      {notice && <FormAlert tone="success" title={notice} className="mb-8" />}

      <header className="flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          <Avatar name={profile.fullName} url={profile.avatarUrl} size="lg" className="shadow-float" />
          <div className="min-w-0">
            <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-balance text-ink md:text-[2.25rem]">{profile.fullName}</h1>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
              <li className="inline-flex items-center gap-1.5">
                <Mail aria-hidden className="size-4" strokeWidth={1.85} />
                <span className="break-all">{user.email}</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CalendarDays aria-hidden className="size-4" strokeWidth={1.85} />
                Member since {memberSince(user.createdAt)}
              </li>
            </ul>
            {(level || path) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {level && (
                  <span className="rounded-full bg-sunken px-3 py-1 text-[0.8125rem] font-medium text-ink">{level}</span>
                )}
                {path && (
                  <span className="rounded-full bg-lavender/18 px-3 py-1 text-[0.8125rem] font-medium text-lavender-ink">
                    Exploring {path.title}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 self-start md:self-auto">
          <ButtonLink to={routes.portfolio} variant="secondary">
            Portfolio
          </ButtonLink>
          <ButtonLink to={routes.communityMember(user.id)} variant="secondary">
            Community profile
          </ButtonLink>
          <ButtonLink to={routes.editProfile} variant="secondary">
            <PenLine aria-hidden />
            Edit profile
          </ButtonLink>
        </div>
      </header>

      {remaining.length > 0 && (
        <section aria-labelledby="checklist-title" className="mt-10 rounded-3xl bg-sunken/70 p-6 md:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="checklist-title" className="text-h3 font-semibold text-ink">
              Finish setting up your profile
            </h2>
            <p className="text-sm text-ink-muted tabular-nums">
              {checklist.length - remaining.length} of {checklist.length} done
            </p>
          </div>
          <div
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="Profile completeness"
            aria-valuemin={0}
            aria-valuemax={checklist.length}
            aria-valuenow={checklist.length - remaining.length}
          >
            <div
              className="h-full rounded-full bg-ink transition-[width]"
              style={{ width: `${((checklist.length - remaining.length) / checklist.length) * 100}%` }}
            />
          </div>
          <ul className="mt-5 flex flex-wrap gap-2">
            {remaining.map((item) => (
              <li key={item.label}>
                <Link
                  to={`${routes.editProfile}#${item.section}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm text-ink ring-1 ring-line transition-shadow hover:ring-line-strong"
                >
                  {item.label}
                  <ArrowRight aria-hidden className="size-3.5 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="card divide-y divide-line self-start">
          <Row title="About" edit="about">
            {profile.bio ? (
              <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink">{profile.bio}</p>
            ) : (
              <Missing>No bio yet. A sentence or two about where you’re starting from helps.</Missing>
            )}
          </Row>

          <Row title="Career goals" edit="career">
            {profile.careerGoals ? (
              <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink">{profile.careerGoals}</p>
            ) : (
              <Missing>What would you like to be doing in a year? Write it down here.</Missing>
            )}
          </Row>

          <Row title="Skills" edit="skills">
            {profile.skills.length ? (
              <ul className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <li key={skill} className="rounded-lg bg-sunken px-2.5 py-1 text-sm font-medium text-ink">
                    {skill}
                  </li>
                ))}
              </ul>
            ) : (
              <Missing>No skills listed yet. Add what you already know, even the basics.</Missing>
            )}
          </Row>

          <Row title="Areas of interest" edit="career">
            {interestLabels.length ? (
              <ul className="flex flex-wrap gap-2">
                {interestLabels.map((area) => (
                  <li key={area.value} className="rounded-full px-3 py-1 text-sm text-ink ring-1 ring-line">
                    {area.label}
                  </li>
                ))}
              </ul>
            ) : (
              <Missing>No interests chosen yet.</Missing>
            )}
          </Row>
        </div>

        <aside className="space-y-6">
          {path ? (
            <section aria-label="Career path" className="tone-inverse rounded-3xl bg-canvas p-6 text-ink md:p-7">
              <p className="text-label font-medium tracking-wide text-ink-muted uppercase">Your career path</p>
              <div className="mt-4 flex items-center gap-3">
                <IconTile icon={careerIcon(path.slug)} tone={fieldTones[path.field]} />
                <div>
                  <p className="text-h3 font-semibold">{path.title}</p>
                  <p className="text-sm text-ink-muted">{getField(path.field)?.name}</p>
                </div>
              </div>
              <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-muted">{path.tagline}</p>
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
                <div>
                  <dt className="text-ink-muted">Difficulty</dt>
                  <dd className="mt-1 font-medium">
                    <DifficultyMeter level={path.difficulty} />
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Typical preparation</dt>
                  <dd className="mt-1 font-medium">{path.duration.label}</dd>
                </div>
              </dl>
              <div className="mt-5 border-t border-line pt-5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-ink-muted">Roadmap progress</span>
                  <span className="font-medium tabular-nums">
                    {roadmap ? `${roadmap.overall.percent}%` : progress.status === 'loading' ? '…' : '–'}
                  </span>
                </div>
                {roadmap ? (
                  <>
                    <div
                      role="progressbar"
                      aria-label="Roadmap progress"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={roadmap.overall.percent}
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
                    >
                      <div className="h-full rounded-full bg-ink" style={{ width: `${roadmap.overall.percent}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-ink-muted tabular-nums">
                      {roadmap.overall.completed} of {roadmap.overall.total} required topics ·{' '}
                      {roadmap.stagesCompleted} of {roadmap.totalStages} stages
                    </p>
                  </>
                ) : (
                  progress.status === 'error' && (
                    <p className="mt-2 text-xs text-ink-muted">Progress couldn’t be loaded right now.</p>
                  )
                )}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <ButtonLink to={routes.roadmapFor(path.slug)} size="sm">
                  Open roadmap
                  <ArrowRight aria-hidden />
                </ButtonLink>
                <ButtonLink to={routes.path(path.slug)} variant="secondary" size="sm">
                  Path guide
                </ButtonLink>
              </div>
              {otherRoadmaps.length > 0 && (
                <div className="mt-6 border-t border-line pt-5">
                  <p className="text-sm text-ink-muted">Also exploring</p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {otherRoadmaps.map((item) => (
                      <li key={item.careerSlug}>
                        <Link
                          to={routes.roadmapFor(item.careerSlug)}
                          className="flex justify-between gap-3 rounded-sm font-medium hover:underline"
                        >
                          <OtherRoadmapTitle slug={item.careerSlug} />
                          <span className="text-ink-muted tabular-nums">{item.overall.percent}%</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ) : profile.careerPath && careerStatus !== 'error' ? (
            <section aria-label="Career path" aria-busy className="h-72 animate-pulse rounded-3xl bg-sunken" />
          ) : (
            <Panel title="Career path" edit="career">
              <Missing>You haven’t chosen a path yet.</Missing>
              <Link
                to={routes.paths}
                className="mt-3 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-ink hover:underline"
              >
                Explore career paths
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
              <Link
                to={routes.discovery}
                className="mt-2 flex items-center gap-1.5 rounded-sm text-sm text-ink-muted hover:text-ink hover:underline"
              >
                Not sure? Take the career discovery assessment
              </Link>
            </Panel>
          )}

          <Panel title="Links" edit="links">
            {profile.githubUrl || profile.linkedinUrl ? (
              <div className="space-y-4">
                {profile.githubUrl && <ExternalProfileLink href={profile.githubUrl} network="github" label="GitHub" />}
                {profile.linkedinUrl && (
                  <ExternalProfileLink href={profile.linkedinUrl} network="linkedin" label="LinkedIn" />
                )}
              </div>
            ) : (
              <Missing>No links added.</Missing>
            )}
          </Panel>
        </aside>
      </div>
    </PageShell>
  )
}
