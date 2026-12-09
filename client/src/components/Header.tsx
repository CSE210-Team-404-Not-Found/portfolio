import type { DidString } from '@atproto/lex'
import { Moon, Sun } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../auth/auth-context.ts'
import { handleOrDid, INVALID_HANDLE } from '../auth/handle.ts'
import { useProfile } from '../profile/useProfile.ts'

type Theme = 'light' | 'dark'
const THEME_STORAGE_KEY = 'atfolio-theme'

/**
 * True when the page was loaded by the sign-in redirect, which puts its result
 * in the URL (`#state=…&code=…`, or `error=…` if cancelled). Read once on mount:
 * the OAuth client clears the URL while it finishes signing in.
 */
function isReturningFromSignIn(): boolean {
  const query = window.location.hash.slice(1) || window.location.search.slice(1)
  const params = new URLSearchParams(query)
  return params.has('state') && (params.has('code') || params.has('error'))
}

export function Header() {
  const auth = useAuth()
  const [returningFromSignIn] = useState(isReturningFromSignIn)
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light',
  )
  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  return (
    <header className="border-b border-ink/0 pt-2">
      <div className="mx-auto flex h-12 w-full items-center justify-between px-6 md:px-8 lg:w-[80vw] lg:px-0">
        <Link to="/" className="shrink-0">
          <img src="/brand/atfolio-lockup.svg" alt="ATFolio" className="h-8 w-auto dark:hidden" />
          <img src="/brand/atfolio-lockup-dark.svg" alt="" aria-hidden="true" className="hidden h-8 w-auto dark:block" />
        </Link>
        {auth.status === 'signed-out' && (
          <div className="mr-7 ml-auto hidden items-center gap-7 text-label text-ink/70 md:flex">
            <a href="/#possibilities">The possibilities</a>
            <a href="/#protocol">Why AT Protocol?</a>
            <a href="/#steps">How it works</a>
          </div>
        )}
        {auth.status === 'loading' && (
          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            {returningFromSignIn && (
              <span role="status" className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900 dark:border-neutral-700 dark:border-t-neutral-100"
                />
                Signing you in…
              </span>
            )}
          </div>
        )}
        {auth.status === 'signed-in' && (
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <SignedInUser did={auth.session.did} handle={auth.session.handle} />
          </div>
        )}
        {auth.status === 'signed-out' && (
          <div className="flex items-center gap-3">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <Link
              to="/login"
              className="rounded-full bg-ink px-4 py-1.5 text-label font-medium text-white hover:bg-ink/85 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
            >
              Sign in with Bluesky ↗
            </Link>
          </div>
        )}
      </div>
    </header>
  )
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? Sun : Moon

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={theme === 'dark'}
      title={`Switch to ${nextTheme} mode`}
      onClick={onToggle}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-taupe hover:bg-warm-gray/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-taupe"
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

/** Touch screens can't hover, so there the menu opens on tap instead. Same check as ShareButton. */
function isTouchScreen(): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches === true
}

function SignedInUser({ did, handle }: { did: DidString; handle: string }) {
  const { signOut } = useAuth()
  const { data: profile } = useProfile(did)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  // The handle can be unconfirmed (e.g. its server is briefly down); fall back to the display name.
  const label = handle === INVALID_HANDLE ? (profile?.displayName ?? 'Your account') : `@${handle}`
  const profileParams = { handle: handleOrDid({ did, handle }) }

  function closeMenu() {
    setMenuOpen(false)
    // A tapped link can keep focus, which would hold the menu open through focus-within.
    if (document.activeElement instanceof HTMLElement && menuRef.current?.contains(document.activeElement)) {
      document.activeElement.blur()
    }
  }

  // A tap outside the menu, or Escape, closes it.
  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) closeMenu()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  return (
    // The menu opens on hover, and on keyboard focus anywhere inside (focus-within).
    // On touch screens, tapping the avatar opens it instead of going to the profile.
    <div ref={menuRef} className="group relative">
      <Link
        to="/profile/$handle"
        params={profileParams}
        onClick={(event) => {
          if (!isTouchScreen()) return
          event.preventDefault()
          if (menuOpen) closeMenu()
          else setMenuOpen(true)
        }}
        aria-expanded={isTouchScreen() ? menuOpen : undefined}
        className="flex items-center gap-3 rounded-full py-1 pr-1 pl-3 text-ink transition-colors group-hover:bg-warm-gray/60 focus-visible:outline-2 focus-visible:outline-taupe"
      >
        <span className="text-label font-medium">{label}</span>
        <Avatar src={profile?.avatar} label={label} />
      </Link>
      {/* pt-2 instead of a margin so the pointer can cross the gap without closing the menu. */}
      <div
        className={`absolute top-full right-0 z-20 pt-2 transition-opacity ${
          menuOpen
            ? 'visible opacity-100'
            : 'invisible opacity-0 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100'
        }`}
      >
        <div className="rounded-xl border border-warm-gray bg-surface p-1">
          {/* Only touch screens need this: elsewhere the avatar itself links to the profile. */}
          <Link
            to="/profile/$handle"
            params={profileParams}
            onClick={closeMenu}
            className="hidden w-full rounded-lg px-3 py-2 text-right text-label text-taupe transition-colors pointer-coarse:block hover:bg-warm-gray/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-taupe"
          >
            Profile
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="block w-full rounded-lg px-3 py-2 text-right text-label text-taupe transition-colors hover:bg-warm-gray/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-taupe"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}

// Falls back to the label's first letter when the profile has no avatar or can't be loaded.
function Avatar({ src, label }: { src?: string; label: string }) {
  if (src) {
    return <img src={src} alt="" className="h-8 w-8 rounded-full object-cover" />
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 items-center justify-center rounded-full bg-warm-gray text-sm font-medium text-taupe"
    >
      {label.replace(/^@/, '')[0].toUpperCase()}
    </span>
  )
}
