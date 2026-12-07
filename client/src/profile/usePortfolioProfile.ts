import { Client, type DidString } from '@atproto/lex'
import { skipToken, useQuery } from '@tanstack/react-query'
import { getRecordIfExists } from '../atproto/records.ts'
import profileLexicon, { type Main as ProfileRecord } from '../lexicons/com/at-folio/profile.ts'
import { queryKeys } from '../query/keys.ts'
import { getBlobUrl } from '../atproto/blob-url.ts'
import { getPdsUrl } from '../atproto/resolve-pds.ts'

// a link as the page and the edit form use it
export type ProfileLink = { label: string; url: string }

// what the page shows, with the avatar turned into a url
export type PortfolioProfile = Omit<ProfileRecord, '$type' | 'avatar'> & { avatarUrl?: string }

/** Loads someone's portfolio profile record from their PDS, or null if they haven't made one. */
async function loadPortfolioProfile(did: DidString): Promise<PortfolioProfile | null> {
  const pdsUrl = await getPdsUrl(did)
  // there's only ever one so it always lives at rkey "self"
  const record = await getRecordIfExists(new Client(pdsUrl), profileLexicon, { repo: did })
  // they have a bluesky account but haven't set up a portfolio yet
  if (!record) return null
  const { avatar, ...rest } = record
  return { ...rest, avatarUrl: avatar && getBlobUrl(pdsUrl, did, avatar) }
}

/** Someone's portfolio profile (not their Bluesky one). Waits for the did, which comes from their Bluesky profile. */
export function usePortfolioProfile(did: DidString | undefined) {
  return useQuery({
    queryKey: queryKeys.portfolioProfile(did),
    queryFn: did ? () => loadPortfolioProfile(did) : skipToken,
  })
}
