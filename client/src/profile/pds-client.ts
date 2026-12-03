// helpers for talking to someone's pds with @atproto/lex
// reading their public records is just new Client(pdsUrl), no sign in needed
// records are checked against our lexicons (in client/lexicons)
import { Client, XrpcResponseError } from '@atproto/lex'

/** Writes to the signed in user's own pds, as them. */
export async function signedInClient(did: string) {
  // oauth-client is loaded with import() everywhere since it's most of the app's javascript
  const { restoreOAuthSession } = await import('../auth/oauth-client.ts')
  return new Client(await restoreOAuthSession(did), { validateRequest: true })
}

/** The record isn't there, like when someone hasn't made a portfolio profile yet. */
export function isRecordNotFound(error: unknown) {
  return error instanceof XrpcResponseError && error.error === 'RecordNotFound'
}

/** Their session wasn't given permission to change these records. */
export function isNotAllowed(error: unknown) {
  return error instanceof XrpcResponseError && (error.status === 401 || error.status === 403)
}
