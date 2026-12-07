import type { DidString } from '@atproto/lex'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getRecordIfExists } from '../atproto/records.ts'
import profileLexicon, { type Link, type Main as ProfileRecord } from '../lexicons/com/at-folio/profile.ts'
import type { ProfileFields } from '../pages/profile-page/EditProfileForm.tsx'
import { queryKeys } from '../query/keys.ts'
import { signedInClient } from './pds-client.ts'

// fullName is left out since it's required and always set
const OPTIONAL_TEXT_FIELDS = [
  'jobTitle',
  'headline',
  'tagline',
  'availability',
  'description',
  'location',
  'openTo',
  'email',
  'workSubtitle',
] as const

async function savePortfolioProfile(did: DidString, fields: ProfileFields) {
  const client = await signedInClient(did)

  // put replaces the whole record so start from what's there, if there is one yet
  // that way the avatar and anything else we don't edit yet doesn't get wiped
  const existing: Partial<ProfileRecord> = (await getRecordIfExists(client, profileLexicon, {})) ?? {}
  const record = { ...existing, fullName: fields.fullName.trim() }

  for (const key of OPTIONAL_TEXT_FIELDS) {
    // leave out empty ones so they don't show (and the intro falls back to the bluesky bio)
    const value = fields[key].trim()
    if (value) record[key] = value
    else delete record[key]
  }
  // half filled in links get dropped
  const links = fields.links
    // the url input only takes urls, and saving checks it against the lexicon too
    .map((link) => ({ label: link.label.trim(), url: link.url.trim() as Link['url'] }))
    .filter((link) => link.label && link.url)
  if (links.length > 0) record.links = links
  else delete record.links

  await client.put(profileLexicon, record)
}

/** Saves the signed in user's portfolio profile to their PDS. */
export function useSavePortfolioProfile(did: DidString) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (fields: ProfileFields) => savePortfolioProfile(did, fields),
    // load it again so the page shows what was just saved
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.portfolioProfile(did) }),
  })
}
