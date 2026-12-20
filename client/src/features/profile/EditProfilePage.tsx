import { Check } from 'lucide-react'
import { type FormEvent, useId, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { MultiChipGroup } from '@/components/ui/Chips'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { SubmitButton, TextAreaField, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useCareerSummary } from '@/features/careers/careersApi'
import { useAuth, useCurrentUser } from '@/features/auth/authContext'
import { CareerPathSelect } from '@/features/auth/CareerPathSelect'
import {
  type ExperienceLevel,
  experienceLevels,
  type InterestArea,
  interestAreas,
  PROFILE_LIMITS,
} from '@/features/auth/profileOptions'
import type { Profile, UserResponse } from '@/features/auth/types'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useFormAction } from '@/lib/useFormAction'
import { usePageTitle } from '@/lib/usePageTitle'
import { AvatarEditor } from './AvatarEditor'
import { PageShell } from '@/features/dashboard/PageShell'
import { EditSection } from './EditSection'
import type { ProfileNotice } from './ProfilePage'
import { SkillsInput } from './SkillsInput'

type EditableProfile = Omit<Profile, 'avatarUrl' | 'githubUrl' | 'linkedinUrl' | 'experienceLevel' | 'careerPath'> & {
  experienceLevel: ExperienceLevel | ''
  careerPath: string
  githubUrl: string
  linkedinUrl: string
}

const sections = [
  { id: 'photo', label: 'Photo' },
  { id: 'about', label: 'About you' },
  { id: 'career', label: 'Career' },
  { id: 'skills', label: 'Skills' },
  { id: 'links', label: 'Links' },
]

function toForm(profile: Profile): EditableProfile {
  return {
    fullName: profile.fullName,
    bio: profile.bio,
    experienceLevel: profile.experienceLevel ?? '',
    interests: profile.interests,
    careerGoals: profile.careerGoals,
    careerPath: profile.careerPath ?? '',
    skills: profile.skills,
    githubUrl: profile.githubUrl ?? '',
    linkedinUrl: profile.linkedinUrl ?? '',
  }
}

/** Experience level as a set of radio cards. */
function ExperienceChoice({
  value,
  onChange,
  error,
}: {
  value: ExperienceLevel | ''
  onChange: (value: ExperienceLevel) => void
  error?: string
}) {
  const name = useId()
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-3 text-sm font-medium text-ink">Experience level</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {experienceLevels.map((level) => {
          const checked = value === level.value
          return (
            <label
              key={level.value}
              className={cn(
                'relative flex cursor-pointer items-start gap-3 rounded-xl p-4 ring-1 transition-shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent',
                checked ? 'bg-surface ring-ink shadow-soft' : 'bg-surface/60 ring-line hover:ring-line-strong',
              )}
            >
              <input
                type="radio"
                name={`experience-${name}`}
                value={level.value}
                checked={checked}
                onChange={() => onChange(level.value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'mt-0.5 flex size-[1.125rem] shrink-0 items-center justify-center rounded-full ring-1',
                  checked ? 'bg-ink text-canvas ring-ink' : 'ring-line-strong',
                )}
              >
                {checked && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">{level.label}</span>
                <span className="block text-[0.8125rem] text-ink-muted">{level.description}</span>
              </span>
            </label>
          )
        })}
      </div>
      {error && (
        <p id={`${name}-error`} className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}

export function EditProfilePage() {
  const user = useCurrentUser()
  const { setUser } = useAuth()
  const navigate = useNavigate()
  usePageTitle('Edit profile')

  const initial = useMemo(() => toForm(user.profile), [user.profile])
  const [form, setForm] = useState<EditableProfile>(initial)
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()

  const dirty = JSON.stringify(form) !== JSON.stringify(initial)
  const { career: path } = useCareerSummary(form.careerPath || null)
  const skillSuggestions = path ? path.technologies.flatMap((group) => group.items) : []

  const update = <K extends keyof EditableProfile>(name: K, value: EditableProfile[K]) => {
    setForm((current) => ({ ...current, [name]: value }))
    clearFieldError(name)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!check(form.fullName.trim().length < 2 ? { fullName: 'Enter your full name.' } : {})) return

    const result = await run(() => api<UserResponse>('/profile/me', { method: 'PATCH', body: form }))
    if (result) {
      setUser(result.user)
      const state: ProfileNotice = { notice: 'Your profile has been saved.' }
      navigate(routes.profile, { state })
    }
  }

  const hasErrors = Object.keys(fieldErrors).length > 0

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: 'Your profile', to: routes.profile }, { label: 'Edit profile' }]} />
      <h1 className="mt-6 text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Edit your profile</h1>
      <p className="mt-3 max-w-[38rem] text-lede text-ink-muted">
        Everything here is optional apart from your name. Fill in what helps you, and change it whenever you like.
      </p>

      <div className="mt-10 grid gap-10 xl:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="Profile sections" className="hidden xl:block">
          <ul className="sticky top-28 space-y-1 border-l border-line">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="-ml-px block border-l border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-ink hover:text-ink"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-[46rem] min-w-0 space-y-6">
          <EditSection id="photo" title="Profile photo" description="Shown on your profile. Changes save straight away.">
            <AvatarEditor />
          </EditSection>

          <form noValidate onSubmit={onSubmit} className="space-y-6">
            <EditSection id="about" title="About you">
              <div className="space-y-5">
                <TextField
                  label="Full name"
                  name="fullName"
                  autoComplete="name"
                  value={form.fullName}
                  error={fieldErrors.fullName}
                  onChange={(event) => update('fullName', event.target.value)}
                />
                <TextField
                  label="Email address"
                  name="email"
                  value={user.email}
                  disabled
                  hint="Your sign-in email can’t be changed here yet."
                />
                <TextAreaField
                  label="Short bio"
                  name="bio"
                  optional
                  maxLength={PROFILE_LIMITS.bio}
                  value={form.bio}
                  error={fieldErrors.bio}
                  placeholder="Where you’re starting from, and what got you interested in tech."
                  onChange={(event) => update('bio', event.target.value)}
                />
              </div>
            </EditSection>

            <EditSection id="career" title="Career" description="Where you are now and where you’d like to go.">
              <div className="space-y-6">
                <ExperienceChoice
                  value={form.experienceLevel}
                  error={fieldErrors.experienceLevel}
                  onChange={(value) => update('experienceLevel', value)}
                />
                <CareerPathSelect
                  name="careerPath"
                  value={form.careerPath}
                  error={fieldErrors.careerPath}
                  hint={
                    <>
                      Not sure? Compare all 13 in{' '}
                      <Link to={routes.paths} className="font-medium text-ink underline underline-offset-4">
                        Explore career paths
                      </Link>{' '}
                      or take the{' '}
                      <Link to={routes.discovery} className="font-medium text-ink underline underline-offset-4">
                        career discovery assessment
                      </Link>
                      .
                    </>
                  }
                  onChange={(event) => update('careerPath', event.target.value)}
                />
                <div>
                  <p className="mb-3 text-sm font-medium text-ink">
                    Areas of interest <span className="font-normal text-ink-muted">(choose any)</span>
                  </p>
                  <MultiChipGroup<InterestArea>
                    label="Areas of interest"
                    options={interestAreas}
                    values={form.interests}
                    onChange={(values) => update('interests', values)}
                  />
                  {fieldErrors.interests && <p className="mt-2 text-sm text-danger">{fieldErrors.interests}</p>}
                </div>
                <TextAreaField
                  label="Career goals"
                  name="careerGoals"
                  optional
                  maxLength={PROFILE_LIMITS.careerGoals}
                  value={form.careerGoals}
                  error={fieldErrors.careerGoals}
                  placeholder="For example: get my first junior frontend role within a year, while working part-time."
                  onChange={(event) => update('careerGoals', event.target.value)}
                />
              </div>
            </EditSection>

            <EditSection id="skills" title="Skills" description="What you already know, even the basics.">
              <SkillsInput
                values={form.skills}
                onChange={(values) => update('skills', values)}
                suggestions={skillSuggestions}
                suggestionSource={path?.title}
                error={fieldErrors.skills}
              />
            </EditSection>

            <EditSection id="links" title="Links" description="Paste the address of your profile page.">
              <div className="grid gap-5 md:grid-cols-2">
                <TextField
                  label="GitHub"
                  name="githubUrl"
                  optional
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://github.com/your-name"
                  value={form.githubUrl}
                  error={fieldErrors.githubUrl}
                  onChange={(event) => update('githubUrl', event.target.value)}
                />
                <TextField
                  label="LinkedIn"
                  name="linkedinUrl"
                  optional
                  inputMode="url"
                  placeholder="https://www.linkedin.com/in/your-name"
                  value={form.linkedinUrl}
                  error={fieldErrors.linkedinUrl}
                  onChange={(event) => update('linkedinUrl', event.target.value)}
                />
              </div>
            </EditSection>

            <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl bg-surface/95 p-3 pl-5 shadow-float ring-1 ring-line backdrop-blur sm:flex-row sm:items-center sm:justify-between">
              <p role="status" className="text-sm text-ink-muted">
                {formError ? (
                  <span className="text-danger">{formError}</span>
                ) : hasErrors ? (
                  <span className="text-danger">Some fields need attention.</span>
                ) : dirty ? (
                  'You have unsaved changes.'
                ) : (
                  'No changes yet.'
                )}
              </p>
              <div className="flex gap-2">
                <ButtonLink to={routes.profile} variant="ghost">
                  Cancel
                </ButtonLink>
                <SubmitButton pending={pending} pendingLabel="Saving…" disabled={!dirty}>
                  Save changes
                </SubmitButton>
              </div>
            </div>
          </form>

          <p className="px-1 text-sm text-ink-muted">
            Looking for your password?{' '}
            <Link to={`${routes.settings}#password`} className="font-medium text-ink underline underline-offset-4">
              Change it in Settings
            </Link>
            .
          </p>
        </div>
      </div>
    </PageShell>
  )
}
