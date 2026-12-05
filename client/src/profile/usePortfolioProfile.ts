import { useQuery } from '@tanstack/react-query'
import { getBlobUrl, type BlobRef } from './blob-url.ts'
import { getRecord } from './read-records.ts'
import { getPdsUrl } from './resolve-pds.ts'

const PROFILE_COLLECTION = 'com.at-folio.temp.profile'

export type ProfileLink = { label: string; url: string }

// the fields on the page that don't need any extra work to show
type ProfileTextFields = {
  fullName?: string
  jobTitle?: string
  description?: string
  // everything below isn't in Max's lexicon yet
  headline?: string
  tagline?: string
  availability?: string
  location?: string
  openTo?: string
  email?: string
  links?: ProfileLink[]
  workSubtitle?: string
}

type PortfolioProfileRecord = ProfileTextFields & { avatar?: BlobRef }

export type PortfolioProfile = ProfileTextFields & { avatarUrl?: string }

/** Loads someone's portfolio profile (not their bluesky one) from their PDS. */
export function usePortfolioProfile(did: string | undefined) {
  return useQuery({
    queryKey: ['portfolioProfile', did],
    queryFn: async (): Promise<PortfolioProfile | null> => {
      const pdsUrl = await getPdsUrl(did!)
      // there's only ever one so it always lives at rkey "self"
      const record = await getRecord<PortfolioProfileRecord>(
        pdsUrl,
        did!,
        PROFILE_COLLECTION,
        'self',
      )

      // they have a bluesky account but haven't set up a portfolio yet
      if (!record) return null

      const { avatar, ...rest } = record.value
      return { ...rest, avatarUrl: avatar && getBlobUrl(pdsUrl, did!, avatar) }
    },
    // the did comes from their bluesky profile so wait until that has loaded
    enabled: !!did,
    staleTime: 5 * 60 * 1000,
  })
}
