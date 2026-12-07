// reading and writing records on a pds with @atproto/lex, the ways the app needs to
import {
  type Client,
  type GetOptions,
  type Infer,
  type Main,
  type PutOptions,
  type RecordSchema,
  XrpcResponseError,
} from '@atproto/lex'

// what put and create take: the record without its $type, which the lexicon supplies
type RecordInput<T extends RecordSchema> = Omit<Infer<T>, '$type'>

/** The record isn't there, like when someone hasn't made a portfolio profile yet. */
export function isRecordNotFound(error: unknown) {
  return error instanceof XrpcResponseError && error.error === 'RecordNotFound'
}

/** Reads a record, or gives back null when there isn't one. */
export async function getRecordIfExists<const T extends RecordSchema>(
  client: Client,
  lexicon: Main<T>,
  options: GetOptions<T>,
): Promise<Infer<T> | null> {
  try {
    return (await client.get(lexicon, options)).value
  } catch (error) {
    if (isRecordNotFound(error)) return null
    throw error
  }
}

/**
 * Replaces a record with what `update` makes of the one that's there.
 * Put replaces the whole record, so this is how a field changes without wiping the rest.
 */
export async function updateRecord<const T extends RecordSchema>(
  client: Client,
  lexicon: Main<T>,
  options: GetOptions<T> & PutOptions<T>,
  update: (existing: Infer<T>) => RecordInput<T> | Promise<RecordInput<T>>,
): Promise<void> {
  const existing = (await client.get(lexicon, options)).value
  await client.put(lexicon, await update(existing), options)
}

/** The rkey a record's uri ends in (at://did/collection/rkey). */
export function rkeyOf(uri: string): string {
  return uri.slice(uri.lastIndexOf('/') + 1)
}
