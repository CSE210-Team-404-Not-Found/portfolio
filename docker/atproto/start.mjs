// Starts @atproto/dev-env's network the way its own bin does, but on the ports
// the environment gives, so the end-to-end tests can run one beside a
// `docker compose up`. The defaults are the ports docs/local-network.md lists.
import { mockMailer, TestNetwork } from '/usr/local/lib/node_modules/@atproto/dev-env/dist/index.js'
import { generateMockSetup } from '/usr/local/lib/node_modules/@atproto/dev-env/dist/mock/index.js'

const port = (name, fallback) => Number(process.env[name] ?? fallback)
const introspectPort = port('INTROSPECT_PORT', 2581)
const plcPort = port('PLC_PORT', 2582)
const pdsPort = port('PDS_PORT', 2583)
const appviewPort = port('APPVIEW_PORT', 2584)

const network = await TestNetwork.create({
  pds: { port: pdsPort, hostname: 'localhost', enableDidDocWithSession: true },
  bsky: { dbPostgresSchema: 'bsky', port: appviewPort, publicUrl: `http://localhost:${appviewPort}` },
  plc: { port: plcPort },
  // Not exposed; the chat service it expects doesn't run.
  ozone: { port: 2587, chatUrl: 'http://localhost:2590', chatDid: 'did:example:chat' },
  introspect: { port: introspectPort },
})
mockMailer(network.pds)
console.log(`PLC directory http://localhost:${network.plc.port}`)
console.log(`PDS http://localhost:${network.pds.port}`)
console.log(`AppView http://localhost:${network.bsky.port}`)
// e2e/network.ts waits for this line.
console.time('✅ Dev environment is ready')
await generateMockSetup(network)
// Two more accounts beside the mock's alice, bob and carla, so the end-to-end
// tests can make a five-person project. Made the way generateMockSetup makes its own.
for (const [name, n] of [['dan', 3], ['eve', 4]]) {
  const agent = network.pds.getAgent()
  await agent.createAccount({ email: `${name}@test.com`, handle: `${name}.test`, password: 'hunter2' })
  await agent.app.bsky.actor.profile.create(
    { repo: agent.did },
    { displayName: name[0].toUpperCase() + name.slice(1), description: `Test user ${n}` },
  )
}
// so the AppView's account search finds them before anything is told the network is ready
await network.processAll()
console.timeEnd('✅ Dev environment is ready')
