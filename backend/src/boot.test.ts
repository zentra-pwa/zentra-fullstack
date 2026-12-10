import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from './security/auth-cookies'

// Black-box tests of the real entrypoint (src/index.ts). No test touches the database:
// the pool is lazy and only the logout/refresh-without-cookie paths are called.
const ROOT = path.resolve(__dirname, '..')
const FRONTEND_ORIGIN = 'http://localhost:5173'
const ALLOWED_VALUES = 'local, dev, production'
const STARTUP_TIMEOUT_MS = 20_000

async function freePort(): Promise<number> {
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as net.AddressInfo
  server.close()
  await once(server, 'close')
  return port
}

interface Boot {
  started: boolean
  port: number
  exitCode: number | null
  output: string
  stop(): Promise<void>
}

async function boot(appEnv: string | undefined): Promise<Boot> {
  const port = await freePort()
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    // Never read a developer's real backend/.env.
    DOTENV_CONFIG_PATH: path.join(os.tmpdir(), 'zentra-boot-test-no-such.env'),
    PORT: String(port),
    DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:1/postgres',
    ACCESS_TOKEN_SECRET: 'a'.repeat(32),
    FRONTEND_ORIGIN,
    RESEND_API_KEY: 're_boot_test_dummy',
    EMAIL_FROM: 'noreply@example.com',
  }
  if (appEnv !== undefined) env.APP_ENV = appEnv

  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const state = { output: '', exitCode: null as number | null, exited: false }
  const collect = (chunk: Buffer) => {
    state.output += chunk.toString()
  }
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)
  child.on('exit', (code) => {
    state.exited = true
    state.exitCode = code
  })

  const deadline = Date.now() + STARTUP_TIMEOUT_MS
  while (!state.exited && !state.output.includes('Servidor corriendo') && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }

  return {
    started: !state.exited && state.output.includes('Servidor corriendo'),
    port,
    get exitCode() {
      return state.exitCode
    },
    get output() {
      return state.output
    },
    async stop() {
      if (state.exited) return
      const exited = once(child, 'exit')
      child.kill()
      await exited
    },
  }
}

for (const { appEnv, secure } of [
  { appEnv: undefined, secure: false },
  { appEnv: 'local', secure: false },
  { appEnv: 'dev', secure: true },
  { appEnv: 'production', secure: true },
]) {
  test(`entrypoint with APP_ENV=${appEnv ?? '(unset)'} serves the cleared refresh cookie ${secure ? 'with' : 'without'} Secure`, { timeout: 60_000 }, async () => {
    const server = await boot(appEnv)
    try {
      assert.ok(server.started, `server should start. Output:\n${server.output}`)

      const response = await fetch(`http://127.0.0.1:${server.port}/api/auth/logout`, {
        method: 'POST',
        headers: { origin: FRONTEND_ORIGIN },
      })
      const [cookie] = response.headers.getSetCookie()

      assert.equal(response.status, 204)
      assert.ok(cookie?.startsWith(`${REFRESH_COOKIE_NAME}=;`), 'cookie is cleared')
      assert.match(cookie, /; HttpOnly/)
      assert.match(cookie, /; SameSite=Strict/)
      assert.ok(cookie.includes(`; Path=${REFRESH_COOKIE_PATH}`))
      assert.equal(/; Secure/.test(cookie), secure, `Secure should be ${secure}: ${cookie}`)
    } finally {
      await server.stop()
    }
  })
}

for (const invalid of ['prod', 'development', 'Production', '']) {
  test(`entrypoint refuses to start with APP_ENV=${JSON.stringify(invalid)}`, { timeout: 60_000 }, async () => {
    const server = await boot(invalid)
    try {
      assert.equal(server.started, false, 'server must not start')
      assert.notEqual(server.exitCode, 0)
      assert.ok(server.output.includes('APP_ENV'), `message names APP_ENV:\n${server.output}`)
      assert.ok(server.output.includes(ALLOWED_VALUES), `message lists allowed values:\n${server.output}`)
    } finally {
      await server.stop()
    }
  })
}
