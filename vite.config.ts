import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

function gitOutput(args: string): string {
  try {
    return execSync(`git ${args}`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

const packageVersion = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version?: string
  }
).version ?? ''

const appPackageVersion = packageVersion
// script/build-pages builds branches from detached worktrees, so it passes the name in.
const appGitBranch = process.env.APP_GIT_BRANCH?.trim() || gitOutput('branch --show-current')
const appGitCommit = gitOutput('rev-parse --short HEAD')

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  define: {
    __APP_PACKAGE_VERSION__: JSON.stringify(appPackageVersion),
    __APP_GIT_BRANCH__: JSON.stringify(appGitBranch),
    __APP_GIT_COMMIT__: JSON.stringify(appGitCommit),
  },
  server: {
    host: true, // listen on 0.0.0.0 (all interfaces)
    port: 5173,
    // Allow LAN / Tailscale Host headers (Vite DNS-rebinding protection).
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
