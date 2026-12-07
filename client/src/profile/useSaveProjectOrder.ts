import { useMutation, useQueryClient } from '@tanstack/react-query'
import profileLexicon, { type Main as ProfileRecord } from '../lexicons/com/at-folio/profile.ts'
import { isRecordNotFound, signedInClient } from './pds-client.ts'
import type { PortfolioProfile } from './usePortfolioProfile.ts'

/** Sorting belongs to your portfolio, not the shared content of each project. */
export function useSaveProjectOrder(did: string | undefined, fallbackName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (order: string[]) => {
      const client = await signedInClient(did!)
      let existing: Partial<ProfileRecord> = {}
      let cid: string | undefined
      try {
        const current = await client.get(profileLexicon)
        existing = current.value
        cid = current.cid
      } catch (error) {
        if (!isRecordNotFound(error)) throw error
      }
      const record = {
        ...existing,
        fullName: existing.fullName ?? Array.from(fallbackName.trim()).slice(0, 64).join(''),
        projectOrder: [...new Set(order)],
      }
      // A concurrent profile edit must not be overwritten. Retrying reads it afresh.
      if (cid) await client.put(profileLexicon, record, { swapRecord: cid })
      else await client.create(profileLexicon, record, { rkey: 'self' })
      return record
    },
    onSuccess: async (record) => {
      queryClient.setQueryData<PortfolioProfile | null>(['portfolioProfile', did], (current) => ({
        ...current,
        fullName: current?.fullName ?? record.fullName,
        projectOrder: record.projectOrder,
      }))
      await queryClient.invalidateQueries({ queryKey: ['portfolioProfile', did] })
    },
  })
}
