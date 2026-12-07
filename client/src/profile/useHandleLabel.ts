import type { DidString } from '@atproto/lex'
import { useProfile } from './useProfile.ts'

/** "@handle" for someone, or their did until their profile has loaded (or if it can't). */
export function useHandleLabel(did: DidString): string {
  const handle = useProfile(did).data?.handle
  return handle ? `@${handle}` : did
}
