import type { DidString } from '@atproto/lex'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../auth/auth-context.ts'
import { useProfile } from '../profile/useProfile.ts'

/** The handle atproto reports when it can't confirm an account's handle. */
const INVALID_HANDLE = 'handle.invalid'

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

  return (
    <header className="border-b border-ink/0">
      <div className="mx-auto flex h-12 w-full items-center justify-between px-6 md:px-8 lg:w-[80vw] lg:px-0">
        <Link to="/" className="text-label font-bold tracking-[-0.02em]">
          ATFolio
        </Link>
        {auth.status === 'signed-out' && (
          <div className="hidden items-center gap-7 text-label text-ink/70 md:flex">
            <a href="/#possibilities">The possibilities</a>
            <a href="/#protocol">Why AT Protocol?</a>
            <a href="/#steps">How it works</a>
          </div>
        )}
        {auth.status === 'loading' && returningFromSignIn && (
          <span
            role="status"
            className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900 dark:border-neutral-700 dark:border-t-neutral-100"
            />
            Signing you in…
          </span>
        )}
        {auth.status === 'signed-in' && (
          <SignedInUser did={auth.session.did} handle={auth.session.handle} />
        )}
        {auth.status === 'signed-out' && (
          <Link
            to="/login"
            className="rounded-full bg-ink px-4 py-1.5 text-label font-medium text-white hover:bg-ink/85"
          >
            Log in with Bluesky ↗
          </Link>
        )}
      </div>
    </header>
  )
}

function SignedInUser({ did, handle }: { did: DidString; handle: string }) {
  const { signOut } = useAuth()
  const { data: profile } = useProfile(did)
  // The handle can be unconfirmed (e.g. its server is briefly down); fall back to the display name.
  const label = handle === INVALID_HANDLE ? (profile?.displayName ?? 'Your account') : `@${handle}`

  // The profile route takes a handle or a did; use the did when the handle is unconfirmed.
  const profileId = handle === INVALID_HANDLE ? did : handle

  return (
    // The menu opens on hover, and on keyboard focus anywhere inside (focus-within).
    <div className="group relative">
      <Link
        to="/profile/$handle"
        params={{ handle: profileId }}
        className="flex items-center gap-3 rounded-full py-1 pr-1 pl-3 hover:bg-neutral-100 dark:hover:bg-neutral-800"
      >
        <span className="text-sm">{label}</span>
        <Avatar src={profile?.avatar} label={label} />
      </Link>
      {/* pt-2 instead of a margin so the pointer can cross the gap without closing the menu. */}
      <div className="invisible absolute top-full right-0 z-20 pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div className="min-w-40 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-800 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => void signOut()}
            className="block w-full px-4 py-2 text-left text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Sign out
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
      className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-200 text-sm font-medium dark:bg-neutral-700"
    >
      {label.replace(/^@/, '')[0].toUpperCase()}
    </span>
  )
}
