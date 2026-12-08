import { isDidString } from '@atproto/lex'
import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router'
import { RootLayout } from './components/RootLayout.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { InvitePage } from './pages/invite-page/InvitePage.tsx'
import { LoginPage } from './pages/login-page/LoginPage.tsx'
import { ProfilePage } from './pages/profile-page/ProfilePage.tsx'
import { NewProjectPage } from './pages/project-page/NewProjectPage.tsx'
import { ProjectPage } from './pages/project-page/ProjectPage.tsx'
import { ReviewPage } from './pages/review-page/ReviewPage.tsx'

// any url no route matches, including a $did that isn't a did, gets the not-found page
const rootRoute = createRootRoute({ component: RootLayout, notFoundComponent: NotFoundPage })

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$handle',
  component: ProfilePage,
})

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$handle/project/$rkey',
  component: ProjectPage,
})

// a fixed path wins over $rkey, and rkeys are never "new"
const newProjectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$handle/project/new',
  component: NewProjectPage,
})

// compares your copy of a project ($rkey) with a collaborator's ($did)
const reviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$handle/project/$rkey/review/$did',
  // a $did that isn't a did doesn't match, so the url is a not-found page
  params: { parse: ({ did, ...rest }) => (isDidString(did) ? { ...rest, did } : false) },
  component: ReviewPage,
})

// $did and $rkey point at the inviter's copy of the project
// a group invite adds ?group=<did>,<did>&expires=<datetime>
const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite/$did/$rkey',
  params: { parse: ({ did, ...rest }) => (isDidString(did) ? { ...rest, did } : false) },
  validateSearch: (search): { group?: string; expires?: string } => ({
    group: typeof search.group === 'string' ? search.group : undefined,
    expires: typeof search.expires === 'string' ? search.expires : undefined,
  }),
  component: InvitePage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  profileRoute,
  projectRoute,
  newProjectRoute,
  inviteRoute,
  reviewRoute,
])

/** Tests pass a memory history; the app uses the browser's history. */
export function createAppRouter(history?: RouterHistory) {
  return createRouter({ routeTree, history })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
