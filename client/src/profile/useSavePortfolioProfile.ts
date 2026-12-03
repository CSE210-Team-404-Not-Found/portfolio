import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ProfileFields } from '../pages/profile-page/EditProfileForm.tsx'
import { getRecord } from './read-records.ts'
import { getPdsUrl } from './resolve-pds.ts'

const PROFILE_COLLECTION = 'com.at-folio.temp.profile'

const TEXT_FIELDS = [
  'fullName',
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

async function savePortfolioProfile(did: string, fields: ProfileFields) {
  // oauth-client is loaded with import() everywhere since it's most of the app's javascript
  const { restoreOAuthSession } = await import('../auth/oauth-client.ts')
  const session = await restoreOAuthSession(did)

  // putRecord replaces the whole record so start from what's there
  // that way the avatar and anything else we don't edit yet doesn't get wiped
  const pdsUrl = await getPdsUrl(did)
  const existing = await getRecord<Record<string, unknown>>(pdsUrl, did, PROFILE_COLLECTION, 'self')
  const record: Record<string, unknown> = { ...existing?.value, $type: PROFILE_COLLECTION }
  for (const key of TEXT_FIELDS) {
    // leave out empty ones so they don't show (and the intro falls back to the bluesky bio)
    const value = fields[key].trim()
    if (value) record[key] = value
    else delete record[key]
  }
  // half filled in links get dropped
  const links = fields.links
    .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
    .filter((link) => link.label && link.url)
  if (links.length > 0) record.links = links
  else delete record.links

  // the session signs the request so it goes to their pds as them
  const response = await session.fetchHandler('/xrpc/com.atproto.repo.putRecord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ repo: did, collection: PROFILE_COLLECTION, rkey: 'self', record }),
  })
  if (!response.ok) throw new Error(`Couldn't save the profile (${response.status})`)
}

/** Saves the signed in user's portfolio profile to their PDS. */
export function useSavePortfolioProfile(did: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (fields: ProfileFields) => savePortfolioProfile(did!, fields),
    // load it again so the page shows what was just saved
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolioProfile', did] }),
  })
}
