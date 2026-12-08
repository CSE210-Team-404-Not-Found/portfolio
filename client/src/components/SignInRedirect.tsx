import { useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '../auth/auth-context.ts'
import { handleOrDid } from '../auth/handle.ts'

/**
 * Sign-in always comes back to the home page. When it finishes, this opens
 * the user's profile. A restored session stays where it is, so signed-in
 * visitors can still see the home page.
 */
export function SignInRedirect() {
  const auth = useAuth()
  const navigate = useNavigate()
  // Redirect once per sign-in, even though justSignedIn stays set.
  const handled = useRef(false)
  const session = auth.status === 'signed-in' && auth.justSignedIn ? auth.session : undefined

  useEffect(() => {
    if (!session || handled.current) return
    handled.current = true
    void navigate({ to: '/profile/$handle', params: { handle: handleOrDid(session) }, replace: true })
  }, [session, navigate])

  return null
}
