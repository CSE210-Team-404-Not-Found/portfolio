import { QueryClient, type DefaultOptions } from '@tanstack/react-query'

/**
 * Records are read straight from people's PDSs and rarely change under us, so
 * anything loaded in the last five minutes is shown again without a request.
 */
const STALE_TIME = 5 * 60 * 1000

/** The app's query client. Tests pass overrides such as `retryDelay: 0`. */
export function createQueryClient(overrides: DefaultOptions['queries'] = {}) {
  return new QueryClient({ defaultOptions: { queries: { staleTime: STALE_TIME, ...overrides } } })
}
