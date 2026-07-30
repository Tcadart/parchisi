/** Placeholder / unset package versions → fall back to git label. */
const UNSET_VERSIONS = new Set(['', '0.0.0'])

/**
 * Prefer package.json version when set; otherwise branch and/or commit.
 * Values are injected at build/dev start via Vite `define`.
 */
export function getAppBuildLabel(): string {
  const version = __APP_PACKAGE_VERSION__.trim()
  if (version && !UNSET_VERSIONS.has(version)) {
    return version.startsWith('v') ? version : `v${version}`
  }

  const branch = __APP_GIT_BRANCH__.trim()
  const commit = __APP_GIT_COMMIT__.trim()
  if (branch && commit) return `${branch} @ ${commit}`
  if (commit) return commit
  if (branch) return branch
  return 'dev'
}
