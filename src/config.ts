import type { Agent, PackageManagerConfig } from './types.ts'
import { execFile } from 'node:child_process'
import process from 'node:process'

export interface GetPackageManagerConfigOptions {
  /**
   * Directory to read the config from.
   * @default `process.cwd()`
   */
  cwd?: string
}

interface ConfigReader {
  command: string
  args: string[]
  parse: (stdout: string) => PackageManagerConfig
}

function saveExactBoolean(stdout: string): PackageManagerConfig {
  return stdout.trim() === 'true'
    ? { saveExact: true }
    : {}
}

// Agents without a `config get` command (deno, bun, aube, nub, upm) are left out.
const READERS: Partial<Record<Agent, ConfigReader>> = {
  'npm': {
    command: 'npm',
    args: ['config', 'get', 'save-exact'],
    parse: saveExactBoolean,
  },
  'yarn': {
    command: 'yarn',
    args: ['config', 'get', 'save-exact'],
    parse: saveExactBoolean,
  },
  // Yarn Berry has no `save-exact`; an empty range prefix means exact versions.
  'yarn@berry': {
    command: 'yarn',
    args: [
      'config',
      'get',
      'defaultSemverRangePrefix',
      '--json',
    ],
    parse: stdout => stdout.trim() === '""'
      ? { saveExact: true }
      : {},
  },
  'pnpm': {
    command: 'pnpm',
    args: ['config', 'get', 'save-exact'],
    parse: saveExactBoolean,
  },
  'pnpm@6': {
    command: 'pnpm',
    args: ['config', 'get', 'save-exact'],
    parse: saveExactBoolean,
  },
  'pnpm-rush': {
    command: 'pnpm',
    args: ['config', 'get', 'save-exact'],
    parse: saveExactBoolean,
  },
}

/**
 * Reads the package manager config and returns the settings that map to
 * `resolveCommand` options. Runs the agent's `config get` command, so it only
 * works where that CLI is installed. Returns `{}` for unsupported agents or
 * when the command fails.
 *
 * @example
 * ```ts
 * const config = await getPackageManagerConfig('pnpm', { cwd })
 * resolveCommand('pnpm', 'add', ['vite'], { ...config })
 * // with `save-exact=true`: { command: 'pnpm', args: ['add', '--save-exact', 'vite'] }
 * ```
 */
export async function getPackageManagerConfig(
  agent: Agent,
  options: GetPackageManagerConfigOptions = {},
): Promise<PackageManagerConfig> {
  const reader = READERS[agent]
  if (!reader) {
    return {}
  }

  return new Promise((resolve) => {
    execFile(reader.command, reader.args, {
      cwd: options.cwd ?? process.cwd(),
      encoding: 'utf8',
      timeout: 5000,
      // npm, pnpm and yarn are `.cmd` shims on Windows; the args are fixed strings.
      shell: process.platform === 'win32',
    }, (error, stdout) => {
      resolve(error
        ? {}
        : reader.parse(stdout))
    })
  })
}
