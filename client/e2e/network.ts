// Playwright's global setup: starts the local network from compose.yaml and
// the client, both on ports nothing else uses, so they run beside a
// `docker compose up` and a dev server. Returns the teardown that stops them.
// The tests get the addresses from the environment (coverage.ts, network.test.ts).
import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { DockerComposeEnvironment, Wait } from 'testcontainers'

const REPOSITORY = fileURLToPath(new URL('../..', import.meta.url))
const CLIENT = fileURLToPath(new URL('..', import.meta.url))
const VITE = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))

export default async function startNetwork() {
  // All at once, so no two get the same port.
  const [introspect, plc, pds, appview, client] = await Promise.all(
    Array.from({ length: 5 }, freePort),
  )
  const network = await new DockerComposeEnvironment(REPOSITORY, 'compose.yaml')
    .withEnvironment({
      INTROSPECT_PORT: String(introspect),
      PLC_PORT: String(plc),
      PDS_PORT: String(pds),
      APPVIEW_PORT: String(appview),
    })
    // docker/atproto/start.mjs prints this once the accounts are seeded.
    .withWaitStrategy('atproto-1', Wait.forLogMessage('Dev environment is ready'))
    .withStartupTimeout(3 * 60 * 1000)
    .up()

  // The client as `npm run dev:docker` serves it, pointed at the ports above
  // and instrumented so the tests' coverage reaches Sonar (coverage.ts).
  const baseUrl = `http://127.0.0.1:${client}`
  const vite = spawn(process.execPath, [VITE, '--mode', 'docker', '--port', String(client), '--strictPort'], {
    cwd: CLIENT,
    env: {
      ...process.env,
      VITE_COVERAGE: 'true',
      VITE_PLC_DIRECTORY_URL: `http://localhost:${plc}`,
      VITE_HANDLE_RESOLVER: `http://localhost:${pds}`,
      VITE_APPVIEW_URL: `http://localhost:${appview}`,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  await serving(vite, baseUrl)

  process.env.E2E_BASE_URL = baseUrl
  process.env.E2E_PDS_URL = `http://localhost:${pds}`
  process.env.E2E_APPVIEW_URL = `http://localhost:${appview}`

  return async () => {
    vite.kill()
    await network.down()
  }
}

/** A port nothing is listening on right now. */
function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      server.close(() => resolve(port))
    })
  })
}

/** Resolves once the dev server answers at `url`, or rejects if it exits first. */
function serving(vite: ChildProcess, url: string) {
  return new Promise<void>((resolve, reject) => {
    vite.on('exit', (code) => reject(new Error(`The client's dev server exited with ${code} before serving ${url}.`)))
    const poll = async () => {
      try {
        if ((await fetch(url)).ok) return resolve()
      } catch {
        // not up yet
      }
      setTimeout(() => void poll(), 250)
    }
    void poll()
    setTimeout(() => reject(new Error(`The client's dev server didn't answer at ${url} within a minute.`)), 60_000)
  })
}
