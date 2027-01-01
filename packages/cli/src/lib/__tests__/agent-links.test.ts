import { existsSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agents, CANONICAL_DIR } from '../agents.js'
import { installToAgents } from '../storage.js'

vi.mock('node:fs', async importOriginal => ({
  ...(await importOriginal<typeof import('node:fs')>()),
  symlinkSync: vi.fn()
}))

const agent = agents.find(a => a.displayName === 'Claude Code')!
const entry = {
  name: 'Turbo',
  slug: 'turbo',
  webSlug: 'turbo',
  description: 'Turbo docs',
  domain: 'turbo.build',
  category: 'developer-tools',
  llmsTxtUrl: 'https://turbo.build/llms.txt'
}

describe('agent links', () => {
  let projectDir: string
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
  const link = vi.mocked(symlinkSync)

  beforeEach(() => {
    projectDir = mkdtempSync(join(tmpdir(), 'agent-links-'))
    Object.defineProperty(process, 'platform', { value: 'win32' })
  })

  afterEach(() => {
    Object.defineProperty(process, 'platform', platform)
    link.mockReset()
    rmSync(projectDir, { recursive: true, force: true })
  })

  /** Save a skill with one non-universal target. */
  function save() {
    return installToAgents({
      projectDir,
      slug: entry.slug,
      entry,
      content: 'Turbo docs',
      format: 'llms.txt',
      targetAgents: [agent]
    })
  }

  it('prefers a directory symlink when permitted', () => {
    expect(save().failedAgents).toEqual([])
    expect(link).toHaveBeenCalledTimes(1)
    expect(link).toHaveBeenCalledWith(expect.any(String), expect.any(String), 'dir')
  })

  it('uses an absolute Windows junction when symlinks are denied', () => {
    link.mockImplementationOnce(() => {
      throw new Error('EPERM')
    })
    expect(save().agents).toContain(agent.name)
    expect(link).toHaveBeenNthCalledWith(
      2,
      realpathSync(join(projectDir, CANONICAL_DIR, entry.slug)),
      join(projectDir, agent.skillsDir, entry.slug),
      'junction'
    )
  })

  it('preserves the canonical copy and reports the agent if both attempts fail', () => {
    link.mockImplementation(() => {
      throw new Error('EPERM')
    })
    const result = save()
    expect(link).toHaveBeenCalledTimes(2)
    expect(result.failedAgents).toEqual(['Claude Code'])
    expect(result.agents).toEqual(['universal'])
    expect(existsSync(join(projectDir, CANONICAL_DIR, entry.slug, 'SKILL.md'))).toBe(true)
  })

  it('never tries a junction on other platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' })
    link.mockImplementation(() => {
      throw new Error('EPERM')
    })
    expect(save().failedAgents).toEqual(['Claude Code'])
    expect(link).toHaveBeenCalledTimes(1)
  })
})
