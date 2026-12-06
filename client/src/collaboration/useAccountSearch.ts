import type { DidString } from '@atproto/lex'
import { skipToken, useQuery } from '@tanstack/react-query'
import { APPVIEW_URL } from '../profile/useProfile.ts'
import { queryKeys } from '../query/keys.ts'

// bluesky's public search for the "type a name, pick a person" box
const SEARCH_URL = `${APPVIEW_URL}/xrpc/app.bsky.actor.searchActorsTypeahead`
const MAX_RESULTS = 5
// one letter matches too many people to be useful
const MIN_QUERY_LENGTH = 2

export type Account = {
  did: DidString
  handle: string
  displayName?: string
}

async function searchAccounts(query: string): Promise<Account[]> {
  const response = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(query)}&limit=${MAX_RESULTS}`)
  if (!response.ok) throw new Error(`Search failed with ${response.status}`)
  const { actors } = await response.json()
  return actors
}

/** Finds accounts whose handle or name starts with what was typed. */
export function useAccountSearch(text: string) {
  const query = text.trim()
  return useQuery({
    queryKey: queryKeys.accountSearch(query),
    queryFn: query.length >= MIN_QUERY_LENGTH ? () => searchAccounts(query) : skipToken,
  })
}
