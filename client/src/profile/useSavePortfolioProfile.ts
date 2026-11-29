import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ProfileFields } from '../components/profile/EditProfileForm.tsx'
import { getRecord } from './read-records.ts'
import { getPdsUrl } from './resolve-pds.ts'

const PROFILE_COLLECTION = 'com.at-folio.temp.profile'

async function savePortfolioProfile(did: string, fields: ProfileFields) {
  // oauth-client is loaded with import() everywhere since it's most of the app's javascript
  const { restoreOAuthSession } = await import('../auth/oauth-client.ts')
  const session = await restoreOAuthSession(did)

  // putRecord replaces the whole record so start from what's there
  // that way the avatar and anything else we don't edit yet doesn't get wiped
  const pdsUrl = await getPdsUrl(did)
  const existing = await getRecord<Record<string, unknown>>(pdsUrl, did, PROFILE_COLLECTION, 'self')
  const record: Record<string, unknown> = {
    ...existing?.value,
    $type: PROFILE_COLLECTION,
    fullName: fields.fullName.trim(),
    jobTitle: fields.jobTitle.trim(),
    description: fields.description.trim(),
  }
  // leave out empty ones so the page falls back to the bluesky bio
  if (!record.jobTitle) delete record.jobTitle
  if (!record.description) delete record.description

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
