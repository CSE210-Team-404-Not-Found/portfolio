import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router'
import { RootLayout } from './components/RootLayout.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LoginPage } from './pages/login-page/LoginPage.tsx'
import { ProfilePage } from './pages/profile-page/ProfilePage.tsx'
import { NewProjectPage } from './pages/project-page/NewProjectPage.tsx'
import { ProjectPage } from './pages/project-page/ProjectPage.tsx'

const rootRoute = createRootRoute({ component: RootLayout })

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
  path: '/profile/$handle/project/$pid',
  component: ProjectPage,
})

// a fixed path wins over $pid, and rkeys are never "new"
const newProjectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$handle/project/new',
  component: NewProjectPage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  profileRoute,
  projectRoute,
  newProjectRoute,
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
