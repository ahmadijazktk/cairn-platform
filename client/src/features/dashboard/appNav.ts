import {
  Bell,
  Bot,
  FileClock,
  Gauge,
  LibraryBig,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Bookmark,
  Activity,
  HeartHandshake,
  BriefcaseBusiness,
  BookOpen,
  ClipboardCheck,
  Code2,
  Compass,
  FolderGit2,
  LayoutDashboard,
  MessageSquareText,
  Signpost,
  Library,
  type LucideIcon,
  Map as MapIcon,
  Settings,
  UserRound,
  Users,
} from 'lucide-react'
import { routes } from '@/config/site'
import { adminRoutes, can } from '@/features/admin/access'
import type { Permission, User } from '@/features/auth/types'

export interface AppNavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Not built yet: the link opens an honest coming-soon page inside the app. */
  soon?: boolean
  /** A public page that opens outside the app shell. */
  publicPage?: boolean
  /** Only active on an exact URL match. */
  end?: boolean
  /** Shows the unread notification count. */
  unreadBadge?: boolean
  /** Staff pages: shown only to roles that have this permission. */
  permission?: Permission
}

export const appNav: Array<{ title: string; items: AppNavItem[] }> = [
  {
    title: 'Learn',
    items: [
      { label: 'Overview', to: routes.dashboard, icon: LayoutDashboard, end: true },
      { label: 'Progress', to: routes.progress, icon: Activity },
      { label: 'Discover Careers', to: routes.paths, icon: Compass, publicPage: true },
      { label: 'Career Discovery', to: routes.discovery, icon: Signpost },
      { label: 'My Roadmap', to: routes.roadmap, icon: MapIcon },
      { label: 'Resources', to: routes.resources, icon: Library, publicPage: true },
      { label: 'My Courses', to: routes.courses, icon: BookOpen },
      { label: 'Saved', to: routes.saved, icon: Bookmark },
      { label: 'Quizzes', to: routes.quizzes, icon: ClipboardCheck },
      { label: 'Learning Assistant', to: routes.assistant, icon: MessageSquareText },
      { label: 'Practice', to: routes.practice, icon: Code2, soon: true },
      { label: 'Projects', to: routes.projects, icon: FolderGit2 },
      { label: 'Portfolio', to: routes.portfolio, icon: BriefcaseBusiness },
    ],
  },
  {
    title: 'Connect',
    items: [
      { label: 'Community', to: routes.communityHub, icon: Users },
      { label: 'Partners', to: routes.partners, icon: HeartHandshake },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Notifications', to: routes.notifications, icon: Bell, unreadBadge: true },
      { label: 'My Profile', to: routes.profile, icon: UserRound },
      { label: 'Settings', to: routes.settings, icon: Settings },
    ],
  },
  {
    title: 'Staff',
    items: [
      { label: 'Admin overview', to: adminRoutes.overview, icon: Gauge, end: true, permission: 'stats.view' },
      { label: 'Users', to: adminRoutes.users, icon: UserCog, permission: 'users.view' },
      { label: 'Moderation', to: adminRoutes.moderation, icon: ShieldCheck, permission: 'moderation.manage' },
      { label: 'Content', to: adminRoutes.content, icon: LibraryBig, permission: 'content.manage' },
      { label: 'AI usage', to: adminRoutes.ai, icon: Bot, permission: 'ai.view' },
      { label: 'Platform settings', to: adminRoutes.settings, icon: SlidersHorizontal, permission: 'settings.manage' },
      { label: 'Audit log', to: adminRoutes.audit, icon: FileClock, permission: 'audit.view' },
    ],
  },
]

/** The groups and links this account can use: learners never see the staff group. */
export function visibleNav(user: Pick<User, 'permissions'>) {
  return appNav
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.permission || can(user, item.permission)) }))
    .filter((group) => group.items.length > 0)
}
