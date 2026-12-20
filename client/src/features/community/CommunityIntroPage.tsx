import { ArrowRight, Users } from 'lucide-react'
import { Navigate } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import type { RedirectState } from '@/features/auth/RouteGuards'
import { usePageTitle } from '@/lib/usePageTitle'
import { postTypeMeta, postTypes } from './meta'

/**
 * The public front door to CAIRN Connect. The community itself is for signed-in
 * members, so names and posts are shared with members rather than the open web.
 */
export function CommunityIntroPage() {
  usePageTitle('Community')
  const { status } = useAuth()
  if (status === 'authenticated') return <Navigate to={routes.communityHub} replace />
  const state: RedirectState = { from: { pathname: routes.communityHub, search: '' } }

  return (
    <>
      <PageHeader
        badge="CAIRN Connect"
        badgeIcon={Users}
        title="Learn alongside people heading the same way"
        description="Ask questions, share what you are building, and talk through the path into tech with people on your career path. The community is open to everyone with a free CAIRN account."
      >
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to={routes.signUp} state={state} size="lg">
            Join with a free account
            <ArrowRight aria-hidden />
          </ButtonLink>
          <ButtonLink to={routes.signIn} state={state} variant="secondary" size="lg">
            Sign in
          </ButtonLink>
        </div>
      </PageHeader>
      <Container className="pb-20 md:pb-28">
        <div className="grid gap-12 border-t border-line pt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="what-you-can-post">
            <h2 id="what-you-can-post" className="text-label font-medium text-ink-muted uppercase">
              What you can post
            </h2>
            <dl className="mt-4 divide-y divide-line">
              {postTypes.map((t) => (
                <div key={t} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr]">
                  <dt className="font-semibold text-ink">{postTypeMeta[t].label}</dt>
                  <dd className="text-[0.9375rem] text-ink-muted">{postTypeMeta[t].hint}</dd>
                </div>
              ))}
            </dl>
          </section>
          <aside className="space-y-6 text-sm leading-relaxed text-ink-muted">
            <div>
              <h2 className="text-label font-medium uppercase">A space for every path</h2>
              <p className="mt-2">Each of CAIRN’s 13 career paths has its own space, so frontend questions sit with frontend people.</p>
            </div>
            <div>
              <h2 className="text-label font-medium uppercase">Your privacy</h2>
              <p className="mt-2">Members see your name, picture and chosen path. Your email is never shown. Your bio, skills and projects appear only if you make your portfolio public.</p>
            </div>
            <div>
              <h2 className="text-label font-medium uppercase">Kept safe</h2>
              <p className="mt-2">Members can report posts and replies. Moderators review every report, and content several members report is hidden until it is reviewed.</p>
            </div>
          </aside>
        </div>
      </Container>
    </>
  )
}
