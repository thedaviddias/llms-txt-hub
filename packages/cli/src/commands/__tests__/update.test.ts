import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LockfileEntry, RegistryEntry } from '../../types/index.js'
import { update } from '../update.js'

const mocks = vi.hoisted(() => ({
  addEntry: vi.fn(),
  fetchLlmsTxt: vi.fn(),
  getEntry: vi.fn(),
  installToAgents: vi.fn(),
  readLockfile: vi.fn(),
  removeEntry: vi.fn(),
  removeFromAgents: vi.fn()
}))

vi.mock('@clack/prompts', () => ({
  log: { info: vi.fn() },
  note: vi.fn()
}))

vi.mock('../../lib/fetcher.js', () => ({ fetchLlmsTxt: mocks.fetchLlmsTxt }))

vi.mock('../../lib/lockfile.js', () => ({
  addEntry: mocks.addEntry,
  readLockfile: mocks.readLockfile,
  removeEntry: mocks.removeEntry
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

vi.mock('../../lib/registry.js', () => ({
  getEntry: mocks.getEntry,
  loadRegistry: vi.fn(async () => [])
}))

vi.mock('../../lib/storage.js', () => ({
  installToAgents: mocks.installToAgents,
  removeFromAgents: mocks.removeFromAgents
}))

vi.mock('../../lib/telemetry.js', () => ({ track: vi.fn() }))

const oldInstall: LockfileEntry = {
  slug: 'lambdatest',
  format: 'llms.txt',
  sourceUrl: 'https://www.lambdatest.com/llms.txt',
  etag: '"old"',
  lastModified: null,
  fetchedAt: '2026-06-01T00:00:00.000Z',
  checksum: 'old-checksum',
  size: 100,
  name: 'LambdaTest'
}

const renamedEntry: RegistryEntry = {
  slug: 'testmu-ai-formerly-lambdatest',
  webSlug: 'testmu-ai-llms-txt',
  name: 'TestMu AI (Formerly LambdaTest)',
  domain: 'https://www.testmuai.com',
  description:
    'Agentic AI Quality Engineering platform for testing web and mobile apps and AI agents',
  llmsTxtUrl: 'https://www.testmuai.com/llms.txt',
  category: 'developer-tools'
}

describe('update with a renamed listing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.readLockfile.mockReturnValue({
      version: 1,
      updatedAt: '2026-06-01T00:00:00.000Z',
      entries: { lambdatest: oldInstall }
    })
    mocks.getEntry.mockImplementation((slug: string) =>
      slug === renamedEntry.slug ? renamedEntry : undefined
    )
    mocks.fetchLlmsTxt.mockResolvedValue({
      content: '# TestMu AI',
      etag: '"new"',
      lastModified: null,
      notModified: false
    })
    mocks.installToAgents.mockReturnValue({
      checksum: 'new-checksum',
      size: 11,
      agents: ['cursor']
    })
  })

  it('moves an install saved under the old lambdatest slug to the TestMu AI entry', async () => {
    await update(undefined, {})

    expect(mocks.fetchLlmsTxt).toHaveBeenCalledWith({
      url: 'https://www.testmuai.com/llms.txt',
      existingEtag: null
    })
    expect(mocks.installToAgents).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'testmu-ai-formerly-lambdatest', entry: renamedEntry })
    )
    expect(mocks.addEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        entry: expect.objectContaining({
          slug: 'testmu-ai-formerly-lambdatest',
          name: 'TestMu AI (Formerly LambdaTest)',
          sourceUrl: 'https://www.testmuai.com/llms.txt',
          checksum: 'new-checksum'
        })
      })
    )
    expect(mocks.removeFromAgents).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'lambdatest' })
    )
    expect(mocks.removeEntry).toHaveBeenCalledWith(expect.objectContaining({ slug: 'lambdatest' }))
  })

  it('keeps the old install when the renamed entry is not in the registry yet', async () => {
    const oldEntry: RegistryEntry = {
      ...renamedEntry,
      slug: 'lambdatest',
      webSlug: 'lambdatest-llms-txt',
      name: 'LambdaTest',
      llmsTxtUrl: 'https://www.lambdatest.com/llms.txt'
    }
    mocks.getEntry.mockImplementation((slug: string) =>
      slug === oldEntry.slug ? oldEntry : undefined
    )

    await update(undefined, {})

    expect(mocks.fetchLlmsTxt).toHaveBeenCalledWith({
      url: 'https://www.lambdatest.com/llms.txt',
      existingEtag: '"old"'
    })
    expect(mocks.removeFromAgents).not.toHaveBeenCalled()
    expect(mocks.removeEntry).not.toHaveBeenCalled()
  })

  it('keeps the old install when fetching the new URL fails', async () => {
    mocks.fetchLlmsTxt.mockRejectedValue(new Error('network down'))

    await update(undefined, {})

    expect(mocks.addEntry).not.toHaveBeenCalled()
    expect(mocks.removeFromAgents).not.toHaveBeenCalled()
    expect(mocks.removeEntry).not.toHaveBeenCalled()
  })
})
