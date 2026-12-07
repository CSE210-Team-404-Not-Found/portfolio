import type { DidString } from '@atproto/lex'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../query/keys.ts'

// bluesky's appview knows everyone's profile and handle
// `.env.docker` points this at the local network's appview instead
export const APPVIEW_URL: string = import.meta.env.VITE_APPVIEW_URL ?? 'https://public.api.bsky.app'
const GET_PROFILE_URL = `${APPVIEW_URL}/xrpc/app.bsky.actor.getProfile`

export type Profile = {
  did: DidString
  handle: string
  displayName?: string
  description?: string
  avatar?: string
}

// so the profile page can tell "no such account" apart from the server being down
export class ProfileNotFoundError extends Error {
  constructor() {
    super('Profile not found')
    this.name = 'ProfileNotFoundError'
  }
}

/** Loads a user's public Bluesky profile by DID or handle. */
export function useProfile(actor: string) {
  return useQuery({
    queryKey: queryKeys.profile(actor),
    queryFn: async (): Promise<Profile> => {
      // getProfile takes either a did or a handle for actor
      const response = await fetch(`${GET_PROFILE_URL}?actor=${encodeURIComponent(actor)}`)
      // bluesky sends back a 400 when the handle doesn't exist
      if (response.status === 400) throw new ProfileNotFoundError()
      if (!response.ok) throw new Error(`Profile request failed with ${response.status}`)
      return response.json()
    },
    // no point retrying if the account doesn't exist but anything else gets up to 3 tries
    retry: (failureCount, error) => {
      if (error instanceof ProfileNotFoundError) {
        return false
      }
      return failureCount < 3
    },
  })
}
