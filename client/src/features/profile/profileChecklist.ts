import type { User } from '@/features/auth/types'

/** What a complete profile has, each linked to the part of the edit page that fills it in. */
export function profileChecklist(user: User) {
  const p = user.profile
  return [
    { label: 'Add a profile photo', done: Boolean(p.avatarUrl), section: 'photo' },
    { label: 'Write a short bio', done: Boolean(p.bio), section: 'about' },
    { label: 'Set your experience level', done: Boolean(p.experienceLevel), section: 'career' },
    { label: 'Choose a career path', done: Boolean(p.careerPath), section: 'career' },
    { label: 'Pick your areas of interest', done: p.interests.length > 0, section: 'career' },
    { label: 'Describe your career goals', done: Boolean(p.careerGoals), section: 'career' },
    { label: 'List a few skills', done: p.skills.length > 0, section: 'skills' },
    { label: 'Link your GitHub or LinkedIn', done: Boolean(p.githubUrl || p.linkedinUrl), section: 'links' },
  ]
}
