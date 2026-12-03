import { useQuery } from '@tanstack/react-query'
import { APPVIEW_URL } from '../profile/useProfile.ts'

// bluesky's public search for the "type a name, pick a person" box
const SEARCH_URL = `${APPVIEW_URL}/xrpc/app.bsky.actor.searchActorsTypeahead`
const MAX_RESULTS = 5

export type Account = {
  did: string
  handle: string
  displayName?: string
}

/** Finds accounts whose handle or name starts with what was typed. */
export function useAccountSearch(text: string) {
  const query = text.trim()
  return useQuery({
    queryKey: ['accountSearch', query],
    queryFn: async (): Promise<Account[]> => {
      const response = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(query)}&limit=${MAX_RESULTS}`)
      if (!response.ok) throw new Error(`Search failed with ${response.status}`)
      const { actors } = await response.json()
      return actors
    },
    // one letter matches too many people to be useful
    enabled: query.length >= 2,
    staleTime: 5 * 60 * 1000,
  })
}
