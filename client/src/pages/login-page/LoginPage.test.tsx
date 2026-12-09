import { useMemo, useState, type ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Auth, AuthContext, type AuthSession, type AuthState } from '../../auth/auth-context.ts'
import { authError } from '../../auth/errors.ts'
import { createAppRouter } from '../../router.ts'

type SetState = (state: AuthState) => void

type FakeAuthOptions = {
  initial?: AuthState
  /** Plays the part of the real sign-in: moves the fake to whatever state the test needs. */
  signIn?: (handle: string, setState: SetState) => void
  signOut?: () => void
}

// Stands in for AuthProvider, so tests don't load the OAuth library or touch the network.
function FakeAuthProvider({
  initial = { status: 'signed-out' },
  signIn = () => {},
  signOut = () => {},
  children,
}: FakeAuthOptions & { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initial)
  const auth = useMemo<Auth>(
    () => ({
      ...state,
      signIn: async (handle) => signIn(handle, setState),
      signOut: async () => {
        signOut()
        setState({ status: 'signed-out' })
      },
    }),
    [state, signIn, signOut],
  )
  return <AuthContext value={auth}>{children}</AuthContext>
}

function renderApp(options: FakeAuthOptions = {}, path = '/login') {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <FakeAuthProvider {...options}>
        <RouterProvider router={router} />
      </FakeAuthProvider>
    </QueryClientProvider>,
  )
  return router
}

async function submitHandle(handle: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('Handle'), handle)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

const MAYA: AuthSession = { did: 'did:plc:test', handle: 'maya.bsky.social' }

beforeEach(() => {
  localStorage.removeItem('atfolio-theme')
  document.documentElement.classList.remove('dark')
  // Profile lookups fail in tests, so the header falls back to a letter.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 404 })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('atfolio-theme')
  document.documentElement.classList.remove('dark')
})

describe('LoginPage', () => {
  it('signs in with a normalized handle and shows it in the header', async () => {
    const signIn = vi.fn((handle: string, setState: SetState) =>
      setState({ status: 'signed-in', session: { did: 'did:plc:test', handle } }),
    )
    const router = renderApp({ signIn })

    await submitHandle('  @Maya.Bsky.Social ')

    expect(signIn).toHaveBeenCalledWith('maya.bsky.social', expect.any(Function))
    expect(await screen.findByText('@maya.bsky.social')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/maya.bsky.social'))
  })

  it('rejects a handle without a domain before contacting anyone', async () => {
    const signIn = vi.fn()
    renderApp({ signIn })

    await submitHandle('maya')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a full handle, like alice.bsky.social.',
    )
    expect(signIn).not.toHaveBeenCalled()
  })

  it('shows the error from sign-in when the account does not exist', async () => {
    renderApp({
      signIn: (_handle, setState) =>
        setState({ status: 'signed-out', error: authError('account-not-found') }),
    })

    await submitHandle('nobody.bsky.social')

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't find that account.")
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('replaces a format error with the result of the next attempt', async () => {
    renderApp({
      signIn: (_handle, setState) =>
        setState({ status: 'signed-out', error: authError('network') }),
    })

    await submitHandle('maya')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Handle'), '.bsky.social')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't reach the sign-in server.",
    )
  })

  it('shows a message when the user cancelled sign-in on their account page', async () => {
    renderApp({ initial: { status: 'signed-out', error: authError('cancelled') } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled.')
  })

  it('shows a loading state while redirecting', async () => {
    renderApp({ signIn: (_handle, setState) => setState({ status: 'redirecting' }) })

    await submitHandle('maya.bsky.social')

    const button = await screen.findByRole('button', { name: 'Redirecting to sign in…' })
    expect(button).toBeDisabled()
    expect(screen.getByLabelText('Handle')).toBeDisabled()
  })

  it('links to account creation for people without a handle', async () => {
    renderApp()

    expect(await screen.findByRole('link', { name: 'Create one on Bluesky' })).toHaveAttribute(
      'href',
      'https://bsky.app',
    )
  })

  it("redirects to the signed-in user's profile", async () => {
    const router = renderApp({ initial: { status: 'signed-in', session: MAYA } })

    expect(await screen.findByText('@maya.bsky.social')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/maya.bsky.social'))
  })
})

describe('HomePage', () => {
  it('lets signed-in visitors see the landing page', async () => {
    const router = renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/')

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })
})

describe('SignInRedirect', () => {
  it('opens your profile when a sign-in finishes', async () => {
    const router = renderApp(
      { initial: { status: 'signed-in', session: MAYA, justSignedIn: true } },
      '/',
    )

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/maya.bsky.social'))
  })
})

describe('AuthErrorBanner', () => {
  it('shows a cancelled sign-in on the home page, where sign-in returns to', async () => {
    renderApp({ initial: { status: 'signed-out', error: authError('cancelled') } }, '/')

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled.')
  })

  it('can be dismissed', async () => {
    renderApp({ initial: { status: 'signed-out', error: authError('session-expired') } }, '/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('stays hidden on the login page, which shows the error itself', async () => {
    renderApp({ initial: { status: 'signed-out', error: authError('cancelled') } })

    expect(await screen.findAllByRole('alert')).toHaveLength(1)
  })
})

describe('Header', () => {
  it('toggles and remembers the selected theme', async () => {
    renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('atfolio-theme')).toBe('dark')

    cleanup()
    renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/')

    expect(await screen.findByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement).toHaveClass('dark')
  })

  it('signs out and shows the sign-in link again', async () => {
    const signOut = vi.fn()
    renderApp({ initial: { status: 'signed-in', session: MAYA }, signOut }, '/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(signOut).toHaveBeenCalled()
    expect(await screen.findByRole('link', { name: /Sign in with Bluesky/ })).toBeInTheDocument()
  })

  it('says it is signing you in while finishing the sign-in redirect', async () => {
    window.history.replaceState(null, '', '/#state=abc&iss=https%3A%2F%2Fbsky.social&code=xyz')
    try {
      renderApp({ initial: { status: 'loading' } }, '/')

      expect(await screen.findByRole('status')).toHaveTextContent('Signing you in…')
    } finally {
      window.history.replaceState(null, '', '/')
    }
  })

  it('stays quiet while restoring a session on a normal page load', async () => {
    renderApp({ initial: { status: 'loading' } }, '/')

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows a fallback instead of an unconfirmed handle', async () => {
    renderApp(
      {
        initial: {
          status: 'signed-in',
          session: { did: 'did:plc:test', handle: 'handle.invalid' },
        },
      },
      '/',
    )

    expect(await screen.findByText('Your account')).toBeInTheDocument()
    expect(screen.queryByText('@handle.invalid')).not.toBeInTheDocument()
  })

  it('links the name and avatar to your profile page', async () => {
    renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/')

    const link = await screen.findByRole('link', { name: /@maya\.bsky\.social/ })
    expect(link).toHaveAttribute('href', '/profile/maya.bsky.social')
  })

  it('opens the menu on tap on a touch screen, with a link to your profile', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const router = renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/profile/alice.test')
    const user = userEvent.setup()

    const avatar = await screen.findByRole('link', { name: /@maya\.bsky\.social/ })
    await user.click(avatar)

    expect(router.state.location.pathname).toBe('/profile/alice.test')
    expect(avatar).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('link', { name: 'Profile' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/maya.bsky.social'))
    expect(avatar).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the tapped-open menu with a tap outside it', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/profile/alice.test')
    const user = userEvent.setup()

    const avatar = await screen.findByRole('link', { name: /@maya\.bsky\.social/ })
    await user.click(avatar)
    expect(avatar).toHaveAttribute('aria-expanded', 'true')
    await user.click(document.body)

    expect(avatar).toHaveAttribute('aria-expanded', 'false')
  })

  it('goes straight to your profile when the avatar is clicked with a mouse', async () => {
    const router = renderApp({ initial: { status: 'signed-in', session: MAYA } }, '/profile/alice.test')
    const user = userEvent.setup()

    const avatar = await screen.findByRole('link', { name: /@maya\.bsky\.social/ })
    expect(avatar).not.toHaveAttribute('aria-expanded')
    await user.click(avatar)

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/maya.bsky.social'))
  })

  it('links to your profile by did when the handle is unconfirmed', async () => {
    renderApp(
      {
        initial: {
          status: 'signed-in',
          session: { did: 'did:plc:test', handle: 'handle.invalid' },
        },
      },
      '/',
    )

    const link = await screen.findByRole('link', { name: /Your account/ })
    expect(link).toHaveAttribute('href', '/profile/did%3Aplc%3Atest')
  })

  it('links the create buttons to sign-in when signed out', async () => {
    renderApp({}, '/')

    const portfolioLinks = await screen.findAllByRole('link', { name: /Create your portfolio/i })
    expect(portfolioLinks).toHaveLength(2)
    for (const portfolioLink of portfolioLinks) {
      expect(portfolioLink).toHaveAttribute('href', '/login')
    }
  })
})
