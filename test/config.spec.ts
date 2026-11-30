import * as childProcess from 'node:child_process'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPackageManagerConfig } from '../src/config.ts'

vi.mock('node:child_process', () => ({
  execFile: vi.fn(),
}))

function mockStdout(stdout: string, error: Error | null = null) {
  vi.mocked(childProcess.execFile).mockImplementation(((_cmd: string, _args: string[], _opts: unknown, cb: (error: Error | null, stdout: string) => void) => {
    cb(error, stdout)
  }) as any)
}

describe('getPackageManagerConfig', () => {
  beforeEach(() => {
    vi.mocked(childProcess.execFile).mockReset()
  })

  it('returns an empty config for agents without a config command', async () => {
    expect(await getPackageManagerConfig('deno')).toEqual({})
    expect(await getPackageManagerConfig('bun')).toEqual({})
    expect(childProcess.execFile).not.toHaveBeenCalled()
  })

  it.each([
    ['npm', 'npm'],
    ['pnpm', 'pnpm'],
    ['yarn', 'yarn'],
  ] as const)('reads save-exact for %s', async (agent, command) => {
    mockStdout('true\n')
    expect(await getPackageManagerConfig(agent, { cwd: '/project' })).toEqual({ saveExact: true })
    expect(childProcess.execFile).toHaveBeenCalledWith(
      command,
      ['config', 'get', 'save-exact'],
      expect.objectContaining({ cwd: '/project' }),
      expect.any(Function),
    )
  })

  it('returns an empty config when save-exact is not set', async () => {
    mockStdout('undefined\n')
    expect(await getPackageManagerConfig('pnpm')).toEqual({})
  })

  it('reads defaultSemverRangePrefix for yarn berry', async () => {
    mockStdout('""\n')
    expect(await getPackageManagerConfig('yarn@berry')).toEqual({ saveExact: true })
    expect(childProcess.execFile).toHaveBeenCalledWith(
      'yarn',
      [
        'config',
        'get',
        'defaultSemverRangePrefix',
        '--json',
      ],
      expect.any(Object),
      expect.any(Function),
    )

    mockStdout('"^"\n')
    expect(await getPackageManagerConfig('yarn@berry')).toEqual({})
  })

  it('returns an empty config when the command fails', async () => {
    mockStdout('', new Error('not found'))
    expect(await getPackageManagerConfig('npm')).toEqual({})
  })
})
