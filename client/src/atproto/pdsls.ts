/** A record's page on PDSls, a public viewer for AT Protocol data. */
export function pdslsRecordUrl(did: string, collection: string, rkey: string) {
  return `https://pdsls.dev/at://${did}/${collection}/${rkey}`
}
