import { execFileSync } from 'node:child_process'

// Output of a git command, or null if it fails.
export function git(root, ...args) {
  try {
    return execFileSync('git', ['-C', root, ...args], {
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 1 << 28,
    })
      .toString()
      .trimEnd()
  } catch {
    return null
  }
}
