import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { plannedPages, routes } from '@/config/site'
import { AuthPending, GuestOnly, RequireAuth } from '@/features/auth/RouteGuards'
import type { Permission } from '@/features/auth/types'
import { LandingPage } from '@/features/landing/LandingPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'
import { NotFoundPage, PlannedPage } from '@/pages/StatusPage'
import { AppRoot } from './AppRoot'
import { RootLayout } from './RootLayout'

/*
 * Everything but the landing page loads on demand, so the first visit stays light
 * and the career and resource data only arrive with the pages that use them.
 */
const page = {
  paths: () => import('@/features/paths/ExplorePathsPage').then((m) => ({ Component: m.ExplorePathsPage })),
  pathDetail: () => import('@/features/paths/PathDetailPage').then((m) => ({ Component: m.PathDetailPage })),
  resources: () => import('@/features/resources/ResourcesPage').then((m) => ({ Component: m.ResourcesPage })),
  courses: () => import('@/features/courses/CoursesPage').then((m) => ({ Component: m.CoursesPage })),
  course: () => import('@/features/courses/CourseDetailPage').then((m) => ({ Component: m.CourseDetailPage })),
  myCourses: () => import('@/features/courses/MyCoursesPage').then((m) => ({ Component: m.MyCoursesPage })),
  saved: () => import('@/features/resources/SavedPage').then((m) => ({ Component: m.SavedPage })),
  quizzes: () => import('@/features/quizzes/QuizzesPage').then((m) => ({ Component: m.QuizzesPage })),
  quiz: () => import('@/features/quizzes/QuizPage').then((m) => ({ Component: m.QuizPage })),
  quizResults: () => import('@/features/quizzes/QuizResultsPage').then((m) => ({ Component: m.QuizResultsPage })),
  quizAttempt: () => import('@/features/quizzes/AttemptReviewPage').then((m) => ({ Component: m.AttemptReviewPage })),
  projects: () => import('@/features/projects/ProjectsPage').then((m) => ({ Component: m.ProjectsPage })),
  project: () => import('@/features/projects/ProjectDetailPage').then((m) => ({ Component: m.ProjectDetailPage })),
  myProjects: () => import('@/features/projects/MyProjectsPage').then((m) => ({ Component: m.MyProjectsPage })),
  portfolio: () => import('@/features/portfolio/PortfolioEditorPage').then((m) => ({ Component: m.PortfolioEditorPage })),
  publicPortfolio: () => import('@/features/portfolio/PublicPortfolioPage').then((m) => ({ Component: m.PublicPortfolioPage })),
  assessment: () => import('@/features/discovery/AssessmentIntroPage').then((m) => ({ Component: m.AssessmentIntroPage })),
  discovery: () => import('@/features/discovery/DiscoveryHistoryPage').then((m) => ({ Component: m.DiscoveryHistoryPage })),
  discoveryAssessment: () => import('@/features/discovery/AssessmentPage').then((m) => ({ Component: m.AssessmentPage })),
  practice: () => import('@/features/practice/PracticePage').then((m) => ({ Component: m.PracticePage })),
  practiceNew: () => import('@/features/practice/GeneratorPage').then((m) => ({ Component: m.GeneratorPage })),
  practiceSet: () => import('@/features/practice/SetPage').then((m) => ({ Component: m.SetPage })),
  practiceSession: () => import('@/features/practice/SessionPage').then((m) => ({ Component: m.SessionPage })),
  assistant: () => import('@/features/assistant/AssistantPage').then((m) => ({ Component: m.AssistantPage })),
  community: () => import('@/features/community/CommunityIntroPage').then((m) => ({ Component: m.CommunityIntroPage })),
  communityFeed: () => import('@/features/community/CommunityPage').then((m) => ({ Component: m.CommunityPage })),
  communityPost: () => import('@/features/community/PostPage').then((m) => ({ Component: m.PostPage })),
  communityEditor: () => import('@/features/community/PostEditorPage').then((m) => ({ Component: m.PostEditorPage })),
  communityMember: () => import('@/features/community/MemberPage').then((m) => ({ Component: m.MemberPage })),
  progress: () => import('@/features/progress/ProgressPage').then((m) => ({ Component: m.ProgressPage })),
  notifications: () => import('@/features/notifications/NotificationsPage').then((m) => ({ Component: m.NotificationsPage })),
  partners: () => import('@/features/partners/PartnersPage').then((m) => ({ Component: m.PartnersPage })),
  purpose: () => import('@/features/purpose/PurposePage').then((m) => ({ Component: m.PurposePage })),
  signIn: () => import('@/features/auth/SignInPage').then((m) => ({ Component: m.SignInPage })),
  signUp: () => import('@/features/auth/SignUpPage').then((m) => ({ Component: m.SignUpPage })),
  forgotPassword: () => import('@/features/auth/ForgotPasswordPage').then((m) => ({ Component: m.ForgotPasswordPage })),
  resetPassword: () => import('@/features/auth/ResetPasswordPage').then((m) => ({ Component: m.ResetPasswordPage })),
  appLayout: () => import('@/features/dashboard/AppLayout').then((m) => ({ Component: m.AppLayout })),
  dashboard: () => import('@/features/dashboard/DashboardPage').then((m) => ({ Component: m.DashboardPage })),
  profile: () => import('@/features/profile/ProfilePage').then((m) => ({ Component: m.ProfilePage })),
  editProfile: () => import('@/features/profile/EditProfilePage').then((m) => ({ Component: m.EditProfilePage })),
  roadmap: () => import('@/features/roadmap/RoadmapPage').then((m) => ({ Component: m.RoadmapPage })),
  settings: () => import('@/features/settings/SettingsPage').then((m) => ({ Component: m.SettingsPage })),
}

/* Staff pages: a separate chunk family that learners never download. */
const admin = {
  overview: () => import('@/features/admin/OverviewPage').then((m) => ({ Component: m.OverviewPage })),
  users: () => import('@/features/admin/UsersPage').then((m) => ({ Component: m.UsersPage })),
  moderation: () => import('@/features/admin/ModerationPage').then((m) => ({ Component: m.ModerationPage })),
  content: () => import('@/features/admin/ContentPage').then((m) => ({ Component: m.ContentPage })),
  career: () => import('@/features/admin/CareerEditorPage').then((m) => ({ Component: m.CareerEditorPage })),
  resource: () => import('@/features/admin/LearningEditors').then((m) => ({ Component: m.ResourceEditorPage })),
  course: () => import('@/features/admin/LearningEditors').then((m) => ({ Component: m.CourseEditorPage })),
  quiz: () => import('@/features/admin/PracticeEditors').then((m) => ({ Component: m.QuizEditorPage })),
  project: () => import('@/features/admin/PracticeEditors').then((m) => ({ Component: m.ProjectEditorPage })),
  ai: () => import('@/features/admin/AIPage').then((m) => ({ Component: m.AIPage })),
  settings: () => import('@/features/admin/SettingsAdminPage').then((m) => ({ Component: m.SettingsAdminPage })),
  audit: () => import('@/features/admin/AuditPage').then((m) => ({ Component: m.AuditPage })),
}

const guarded = (permission: Permission, children: RouteObject[]): RouteObject => ({
  lazy: () => import('@/features/admin/RequirePermission').then((m) => ({ Component: () => <m.RequirePermission permission={permission} /> })),
  children,
})

export const router = createBrowserRouter([
  {
    element: <AppRoot />,
    HydrateFallback: AuthPending,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <RootLayout />,
        children: [
          // Public pages: open to everyone, signed in or not.
          { index: true, element: <LandingPage /> },
          { path: routes.paths, lazy: page.paths },
          { path: 'paths/:slug', lazy: page.pathDetail },
          { path: routes.resources, lazy: page.resources },
          { path: routes.coursesCatalog, lazy: page.courses },
          { path: 'courses/:slug', lazy: page.course },
          { path: routes.projectsCatalog, lazy: page.projects },
          { path: 'projects/:slug', lazy: page.project },
          { path: 'u/:handle', lazy: page.publicPortfolio },
          { path: routes.purpose, lazy: page.purpose },
          { path: routes.assessment, lazy: page.assessment },
          { path: routes.community, lazy: page.community },
          // A reset link must work whether or not someone is signed in on this browser.
          { path: routes.resetPassword, lazy: page.resetPassword },
          { path: '/get-started', element: <Navigate to={routes.signUp} replace /> },

          // Guest pages: signed-in users are sent on to their dashboard.
          {
            element: <GuestOnly />,
            children: [
              { path: routes.signIn, lazy: page.signIn },
              { path: routes.signUp, lazy: page.signUp },
              { path: routes.forgotPassword, lazy: page.forgotPassword },
            ],
          },

          ...plannedPages.map((planned) => ({
            path: planned.path,
            element: <PlannedPage title={planned.title} description={planned.description} />,
          })),
          { path: '*', element: <NotFoundPage /> },
        ],
      },

      // The signed-in app. Guests are sent to sign in and brought back afterwards.
      {
        element: <RequireAuth />,
        children: [
          {
            lazy: page.appLayout,
            children: [
              { path: routes.dashboard, lazy: page.dashboard },
              { path: routes.progress, lazy: page.progress },
              { path: routes.notifications, lazy: page.notifications },
              { path: routes.partners, lazy: page.partners },
              { path: routes.roadmap, lazy: page.roadmap },
              { path: 'dashboard/roadmap/:slug', lazy: page.roadmap },
              { path: routes.courses, lazy: page.myCourses },
              { path: routes.saved, lazy: page.saved },
              { path: routes.quizzes, lazy: page.quizzes },
              { path: routes.quizResults, lazy: page.quizResults },
              { path: 'dashboard/quizzes/attempts/:id', lazy: page.quizAttempt },
              { path: 'dashboard/quizzes/:slug', lazy: page.quiz },
              { path: routes.practice, lazy: page.practice },
              { path: 'dashboard/practice/new', lazy: page.practiceNew },
              { path: 'dashboard/practice/sets/:id', lazy: page.practiceSet },
              { path: 'dashboard/practice/sessions/:id', lazy: page.practiceSession },
              { path: routes.projects, lazy: page.myProjects },
              { path: routes.portfolio, lazy: page.portfolio },
              { path: routes.discovery, lazy: page.discovery },
              { path: 'dashboard/discovery/:id', lazy: page.discoveryAssessment },
              { path: routes.assistant, lazy: page.assistant },
              { path: 'dashboard/assistant/:id', lazy: page.assistant },
              { path: routes.communityHub, lazy: page.communityFeed },
              { path: routes.communityNew, lazy: page.communityEditor },
              { path: routes.communityModeration, element: <Navigate to="/admin/moderation" replace /> },
              { path: 'dashboard/community/posts/:id', lazy: page.communityPost },
              { path: 'dashboard/community/posts/:id/edit', lazy: page.communityEditor },
              { path: 'dashboard/community/members/:id', lazy: page.communityMember },
              { path: routes.profile, lazy: page.profile },
              { path: routes.editProfile, lazy: page.editProfile },
              { path: routes.settings, lazy: page.settings },

              // Staff. Each request is also checked on the server.
              guarded('stats.view', [{ path: 'admin', lazy: admin.overview }]),
              guarded('users.view', [{ path: 'admin/users', lazy: admin.users }]),
              guarded('moderation.manage', [{ path: 'admin/moderation', lazy: admin.moderation }]),
              guarded('content.manage', [
                { path: 'admin/content', lazy: admin.content },
                { path: 'admin/content/careers/:slug', lazy: admin.career },
                { path: 'admin/content/resources/:slug', lazy: admin.resource },
                { path: 'admin/content/courses/:slug', lazy: admin.course },
                { path: 'admin/content/quizzes/:slug', lazy: admin.quiz },
                { path: 'admin/content/projects/:slug', lazy: admin.project },
              ]),
              guarded('ai.view', [{ path: 'admin/ai', lazy: admin.ai }]),
              guarded('settings.manage', [{ path: 'admin/settings', lazy: admin.settings }]),
              guarded('audit.view', [{ path: 'admin/audit', lazy: admin.audit }]),
            ],
          },
        ],
      },
    ],
  },
])
