// The network itself, at the ports network.ts chose. These tell a broken
// network apart from a broken client.
import { expect, test } from '@playwright/test'

const PDS = process.env.E2E_PDS_URL!
const APP_VIEW = process.env.E2E_APPVIEW_URL!

test('the PDS resolves a seeded handle', async ({ request }) => {
  const res = await request.get(`${PDS}/xrpc/com.atproto.identity.resolveHandle`, {
    params: { handle: 'alice.test' },
  })
  expect(res.ok()).toBe(true)
  const { did } = (await res.json()) as { did: string }
  expect(did).toMatch(/^did:plc:/)
})

test('the AppView serves a seeded profile', async ({ request }) => {
  const res = await request.get(`${APP_VIEW}/xrpc/app.bsky.actor.getProfile`, {
    params: { actor: 'alice.test' },
  })
  expect(res.ok()).toBe(true)
  const { handle } = (await res.json()) as { handle: string }
  expect(handle).toBe('alice.test')
})

// the collaboration tests add people through this search, Dan and Eve included
test('the AppView finds all five test accounts by name', async ({ request }) => {
  for (const handle of ['alice.test', 'bob.test', 'carla.test', 'dan.test', 'eve.test']) {
    const res = await request.get(`${APP_VIEW}/xrpc/app.bsky.actor.searchActorsTypeahead`, {
      params: { q: handle.split('.')[0] },
    })
    expect(res.ok()).toBe(true)
    const { actors } = (await res.json()) as { actors: { handle: string }[] }
    expect(actors.map((actor) => actor.handle)).toContain(handle)
  }
})
