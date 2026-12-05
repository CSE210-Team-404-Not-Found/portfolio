import { Client, type DidString } from '@atproto/lex'
import { useQuery } from '@tanstack/react-query'
import profileLexicon, { type Main as ProfileRecord } from '../lexicons/com/at-folio/profile.ts'
import { getBlobUrl } from './blob-url.ts'
import { isRecordNotFound } from './pds-client.ts'
import { getPdsUrl } from './resolve-pds.ts'

// a link as the page and the edit form use it
export type ProfileLink = { label: string; url: string }

// what the page shows, with the avatar turned into a url
export type PortfolioProfile = Omit<ProfileRecord, '$type' | 'avatar'> & { avatarUrl?: string }

/** Loads someone's portfolio profile (not their bluesky one) from their PDS. */
export function usePortfolioProfile(did: string | undefined) {
  return useQuery({
    queryKey: ['portfolioProfile', did],
    queryFn: async (): Promise<PortfolioProfile | null> => {
      const pdsUrl = await getPdsUrl(did!)
      try {
        // there's only ever one so it always lives at rkey "self"
        const { value } = await new Client(pdsUrl).get(profileLexicon, { repo: did as DidString })
        const { avatar, ...rest } = value
        return { ...rest, avatarUrl: avatar && getBlobUrl(pdsUrl, did!, avatar) }
      } catch (error) {
        // they have a bluesky account but haven't set up a portfolio yet
        if (isRecordNotFound(error)) return null
        throw error
      }
    },
    // the did comes from their bluesky profile so wait until that has loaded
    enabled: !!did,
    staleTime: 5 * 60 * 1000,
  })
}
