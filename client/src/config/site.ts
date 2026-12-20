/**
 * Central route and navigation config. Pages that belong to later phases are
 * listed in `plannedPages` and render an honest "in progress" page until built.
 */

export const routes = {
  home: '/',
  discover: '/#discover',
  assessment: '/assessment',
  paths: '/paths',
  path: (slug: string) => `/paths/${slug}`,
  resources: '/resources',
  /** The public course catalogue; enrollment needs an account. */
  coursesCatalog: '/courses',
  course: (slug: string) => `/courses/${slug}`,
  /** The public project library; working on a project needs an account. */
  projectsCatalog: '/projects',
  project: (slug: string) => `/projects/${slug}`,
  publicPortfolio: (handle: string) => `/u/${handle}`,
  community: '/community',
  purpose: '/purpose',
  signIn: '/sign-in',
  signUp: '/sign-up',
  /** "Get Started" leads to account creation. */
  getStarted: '/sign-up',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  profile: '/profile',
  editProfile: '/profile/edit',
  dashboard: '/dashboard',
  roadmap: '/dashboard/roadmap',
  roadmapFor: (slug: string) => `/dashboard/roadmap/${slug}`,
  /** The learner's enrolled courses. */
  courses: '/dashboard/courses',
  saved: '/dashboard/saved',
  quizzes: '/dashboard/quizzes',
  quizResults: '/dashboard/quizzes/results',
  quiz: (slug: string) => `/dashboard/quizzes/${slug}`,
  quizAttempt: (id: string) => `/dashboard/quizzes/attempts/${id}`,
  practice: '/dashboard/practice',
  /** The learner's project workspace. */
  projects: '/dashboard/projects',
  portfolio: '/dashboard/portfolio',
  communityHub: '/dashboard/community',
  communityPost: (id: string) => `/dashboard/community/posts/${id}`,
  communityEdit: (id: string) => `/dashboard/community/posts/${id}/edit`,
  communityNew: '/dashboard/community/new',
  communityMember: (id: string) => `/dashboard/community/members/${id}`,
  communityModeration: '/dashboard/community/moderation',
  /** Goals, streak, weekly progress, activity and achievements. */
  progress: '/dashboard/progress',
  notifications: '/dashboard/notifications',
  partners: '/dashboard/partners',
  notificationSettings: '/settings#notifications',
  /** Career discovery: past assessments and their results. */
  discovery: '/dashboard/discovery',
  discoveryAssessment: (id: string) => `/dashboard/discovery/${id}`,
  /** The AI learning assistant, optionally opened on a conversation. */
  assistant: '/dashboard/assistant',
  assistantConversation: (id: string) => `/dashboard/assistant/${id}`,
  settings: '/settings',
  privacy: '/privacy',
  terms: '/terms',
} as const

export interface NavItem {
  label: string
  to: string
}

export const primaryNav: NavItem[] = [
  { label: 'Discover', to: routes.discover },
  { label: 'Explore Paths', to: routes.paths },
  { label: 'Resources', to: routes.resources },
  { label: 'Courses', to: routes.coursesCatalog },
  { label: 'Projects', to: routes.projectsCatalog },
  { label: 'Community', to: routes.community },
  { label: 'Our Purpose', to: routes.purpose },
]

export const footerNav: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Platform',
    items: [
      { label: 'Discover', to: routes.discover },
      { label: 'Explore Paths', to: routes.paths },
      { label: 'Resources', to: routes.resources },
      { label: 'Courses', to: routes.coursesCatalog },
      { label: 'Projects', to: routes.projectsCatalog },
      { label: 'Community', to: routes.community },
    ],
  },
  {
    title: 'CAIRN',
    items: [
      { label: 'Our Purpose', to: routes.purpose },
      { label: 'Get Started', to: routes.getStarted },
      { label: 'Sign In', to: routes.signIn },
    ],
  },
  {
    title: 'Legal',
    items: [
      { label: 'Privacy', to: routes.privacy },
      { label: 'Terms', to: routes.terms },
    ],
  },
]

export interface PlannedPage {
  path: string
  title: string
  description: string
}

export const plannedPages: PlannedPage[] = [
  {
    path: routes.privacy,
    title: 'Privacy',
    description: 'Our privacy policy is being written and will be published here before CAIRN launches publicly.',
  },
  {
    path: routes.terms,
    title: 'Terms',
    description: 'Our terms of use are being written and will be published here before CAIRN launches publicly.',
  },
]
