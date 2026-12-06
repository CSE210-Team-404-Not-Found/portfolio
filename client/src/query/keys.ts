/**
 * Every TanStack Query key in the app, so the hooks that load data and the
 * mutations that refresh it can't drift apart. Keys nest: refreshing
 * `queryKeys.project.all(did)` also refreshes every `queryKeys.project.one(did, rkey)`.
 */
export const queryKeys = {
  /** Someone's Bluesky profile, by handle or DID. */
  profile: (actor: string) => ['profile', actor] as const,
  /** Someone's portfolio profile record. */
  portfolioProfile: (did: string | undefined) => ['portfolioProfile', did] as const,
  /** Someone's project list. */
  projects: (did: string | undefined) => ['projects', did] as const,
  project: {
    /** Every project of theirs that has been loaded. */
    all: (did: string | undefined) => ['project', did] as const,
    /** One project, by its rkey. */
    one: (did: string | undefined, rkey: string) => ['project', did, rkey] as const,
  },
  projectCopy: {
    /** Every copy of theirs that has been looked up. */
    all: (did: string | undefined) => ['projectCopy', did] as const,
    /** Their copy of one project, found by the projectId every copy shares. */
    one: (did: string | undefined, projectId: string | undefined) => ['projectCopy', did, projectId] as const,
  },
  /** Bluesky's account search for what was typed. */
  accountSearch: (query: string) => ['accountSearch', query] as const,
}
