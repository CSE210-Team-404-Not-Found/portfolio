import { Client, type DidString } from '@atproto/lex'
import { skipToken, useQuery } from '@tanstack/react-query'
import profileLexicon, { type Main as ProfileRecord } from '../lexicons/com/at-folio/profile.ts'
import { queryKeys } from '../query/keys.ts'
import { getBlobUrl } from './blob-url.ts'
import { isRecordNotFound } from './pds-client.ts'
import { getPdsUrl } from './resolve-pds.ts'

// a link as the page and the edit form use it
export type ProfileLink = { label: string; url: string }

// what the page shows, with the avatar turned into a url
export type PortfolioProfile = Omit<ProfileRecord, '$type' | 'avatar'> & { avatarUrl?: string }

/** Loads someone's portfolio profile record from their PDS, or null if they haven't made one. */
async function loadPortfolioProfile(did: string): Promise<PortfolioProfile | null> {
  const pdsUrl = await getPdsUrl(did)
  try {
    // there's only ever one so it always lives at rkey "self"
    const { value } = await new Client(pdsUrl).get(profileLexicon, { repo: did as DidString })
    const { avatar, ...rest } = value
    return { ...rest, avatarUrl: avatar && getBlobUrl(pdsUrl, did, avatar) }
  } catch (error) {
    // they have a bluesky account but haven't set up a portfolio yet
    if (isRecordNotFound(error)) return null
    throw error
  }
}

/** Someone's portfolio profile (not their Bluesky one). Waits for the did, which comes from their Bluesky profile. */
export function usePortfolioProfile(did: string | undefined) {
  return useQuery({
    queryKey: queryKeys.portfolioProfile(did),
    queryFn: did ? () => loadPortfolioProfile(did) : skipToken,
  })
}
