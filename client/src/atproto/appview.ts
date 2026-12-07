// bluesky's appview knows everyone's profile and handle, and searches accounts
// `.env.docker` points this at the local network's appview instead
export const APPVIEW_URL: string = import.meta.env.VITE_APPVIEW_URL ?? 'https://public.api.bsky.app'
