import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as p from '@clack/prompts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CANONICAL_DIR } from '../../lib/agents.js'
import { fetchLlmsTxt } from '../../lib/fetcher.js'
import { addEntry, readLockfile } from '../../lib/lockfile.js'
import { installToAgents } from '../../lib/storage.js'
import type { RegistryEntry } from '../../types/index.js'
import { info } from '../info.js'
import { install } from '../install.js'
import { remove } from '../remove.js'
import { update } from '../update.js'

const renamedEntry: RegistryEntry = {
  slug: 'testmu-ai-formerly-lambdatest',
  webSlug: 'lambdatest-llms-txt',
  name: 'TestMu AI (Formerly LambdaTest)',
  domain: 'https://www.testmuai.com',
  description:
    'Agentic AI Quality Engineering platform for testing web and mobile apps and AI agents',
  llmsTxtUrl: 'https://www.testmuai.com/llms.txt',
  category: 'developer-tools'
}

const oldEntry: RegistryEntry = {
  ...renamedEntry,
  slug: 'lambdatest',
  name: 'LambdaTest',
  domain: 'https://www.lambdatest.com',
  llmsTxtUrl: 'https://www.lambdatest.com/llms.txt'
}

vi.mock('@clack/prompts', () => ({
  isCancel: () => false,
  log: {
    info: vi.fn(),
    message: vi.fn(),
    step: vi.fn(),
    success: vi.fn(),
    warn: vi.fn()
  },
  multiselect: vi.fn(),
  note: vi.fn(),
  select: vi.fn()
}))

vi.mock('../../lib/agents.js', async importOriginal => ({
  ...(await importOriginal<typeof import('../../lib/agents.js')>()),
  detectInstalledAgents: () => []
}))

vi.mock('../../lib/context.js', () => ({ syncClaudeMd: vi.fn() }))

vi.mock('../../lib/fetcher.js', () => ({
  fetchLlmsTxt: vi.fn(async () => ({
    content: '# TestMu AI\n',
    etag: '"new"',
    lastModified: null,
    notModified: false
  }))
}))

vi.mock('../../lib/logger.js', () => ({
  error: vi.fn(),
  warn: vi.fn(),
  spinner: () => ({
    fail: vi.fn(),
    info: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    succeed: vi.fn(),
    warn: vi.fn()
  })
}))

// The registry after the rename: only the TestMu AI entry
vi.mock('../../lib/registry.js', () => ({
  getEntry: (slug: string) => (slug === renamedEntry.slug ? renamedEntry : undefined),
  loadRegistry: vi.fn(async () => [renamedEntry]),
  resolveSlug: (name: string) => (name === renamedEntry.slug ? renamedEntry : undefined),
  searchRegistry: () => []
}))

vi.mock('../../lib/telemetry.js', () => ({ track: vi.fn() }))

describe('a listing renamed from LambdaTest to TestMu AI', () => {
  let projectDir: string
  const originalIsTTY = process.stdin.isTTY

  beforeEach(() => {
    vi.clearAllMocks()
    projectDir = mkdtempSync(join(tmpdir(), 'llmstxt-renamed-'))
    vi.spyOn(process, 'cwd').mockReturnValue(projectDir)
    process.stdin.isTTY = false

    // An install made before the rename, under the old lambdatest slug
    const { checksum, size } = installToAgents({
      projectDir,
      slug: oldEntry.slug,
      entry: oldEntry,
      content: '# LambdaTest\n',
      format: 'llms.txt',
      targetAgents: []
    })
    addEntry({
      projectDir,
      entry: {
        slug: oldEntry.slug,
        format: 'llms.txt',
        sourceUrl: oldEntry.llmsTxtUrl,
        etag: '"old"',
        lastModified: null,
        fetchedAt: '2026-06-01T00:00:00.000Z',
        checksum,
        size,
        name: oldEntry.name
      }
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.stdin.isTTY = originalIsTTY
    rmSync(projectDir, { recursive: true, force: true })
  })

  it('keeps a single copy when install runs after update', async () => {
    await update(undefined, {})
    await install({ names: [renamedEntry.slug], options: {} })
    await install({ names: [renamedEntry.slug], options: { force: true } })

    expect(readdirSync(join(projectDir, CANONICAL_DIR))).toEqual(['lambdatest'])
    const { entries } = readLockfile(projectDir)
    expect(Object.keys(entries)).toEqual(['lambdatest'])
    expect(entries.lambdatest).toMatchObject({
      name: 'TestMu AI (Formerly LambdaTest)',
      sourceUrl: 'https://www.testmuai.com/llms.txt'
    })
  })

  it('updates the old install when update is given the new slug', async () => {
    await update(renamedEntry.slug, {})

    expect(readdirSync(join(projectDir, CANONICAL_DIR))).toEqual(['lambdatest'])
    expect(readLockfile(projectDir).entries.lambdatest).toMatchObject({
      name: 'TestMu AI (Formerly LambdaTest)',
      sourceUrl: 'https://www.testmuai.com/llms.txt'
    })
  })

  it('removes the old install when remove is given the new slug', async () => {
    await remove(renamedEntry.slug)

    expect(existsSync(join(projectDir, CANONICAL_DIR, 'lambdatest'))).toBe(false)
    expect(readLockfile(projectDir).entries).toEqual({})
  })

  describe('when both slugs are installed', () => {
    beforeEach(() => {
      // A separate copy under the new slug, for example from an older CLI
      const { checksum, size } = installToAgents({
        projectDir,
        slug: renamedEntry.slug,
        entry: renamedEntry,
        content: '# TestMu AI\n',
        format: 'llms.txt',
        targetAgents: []
      })
      addEntry({
        projectDir,
        entry: {
          slug: renamedEntry.slug,
          format: 'llms.txt',
          sourceUrl: renamedEntry.llmsTxtUrl,
          etag: '"new"',
          lastModified: null,
          fetchedAt: '2026-12-01T00:00:00.000Z',
          checksum,
          size,
          name: renamedEntry.name
        }
      })
    })

    it('removes only the install stored under the new slug', async () => {
      await remove(renamedEntry.slug)

      expect(readdirSync(join(projectDir, CANONICAL_DIR))).toEqual(['lambdatest'])
      expect(Object.keys(readLockfile(projectDir).entries)).toEqual(['lambdatest'])
    })

    it('updates only the install stored under the new slug', async () => {
      await update(renamedEntry.slug, {})

      expect(vi.mocked(fetchLlmsTxt)).toHaveBeenCalledTimes(1)
      expect(readLockfile(projectDir).entries.lambdatest).toMatchObject({
        name: 'LambdaTest',
        sourceUrl: 'https://www.lambdatest.com/llms.txt'
      })
    })
  })

  it('shows the old install as installed in info', async () => {
    await info(renamedEntry.slug)

    expect(p.log.success).toHaveBeenCalledWith('Installed')
  })
})
