import { describe, expect, it } from 'vitest'
import type { LockfileEntry, RegistryEntry } from '../../types/index.js'
import { migrateRenamedEntry } from '../renamed-slugs.js'

const oldInstall: LockfileEntry = {
  slug: 'lambdatest',
  format: 'llms.txt',
  sourceUrl: 'https://www.lambdatest.com/llms.txt',
  etag: '"old"',
  lastModified: 'Mon, 01 Jun 2026 00:00:00 GMT',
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

/**
 * Registry lookup that only knows the renamed TestMu AI entry.
 */
function registryWithRenamedEntry(slug: string): RegistryEntry | undefined {
  return slug === renamedEntry.slug ? renamedEntry : undefined
}

describe('migrateRenamedEntry', () => {
  it('moves the old lambdatest slug to the TestMu AI entry and its new URL', () => {
    expect(
      migrateRenamedEntry({ entry: oldInstall, getRegistryEntry: registryWithRenamedEntry })
    ).toEqual({
      ...oldInstall,
      slug: 'testmu-ai-formerly-lambdatest',
      name: 'TestMu AI (Formerly LambdaTest)',
      format: 'llms.txt',
      sourceUrl: 'https://www.testmuai.com/llms.txt',
      etag: null,
      lastModified: null
    })
  })

  it('falls back to llms.txt when the renamed entry has no llms-full.txt', () => {
    const fullInstall: LockfileEntry = {
      ...oldInstall,
      format: 'llms-full.txt',
      sourceUrl: 'https://www.lambdatest.com/llms-full.txt'
    }

    expect(
      migrateRenamedEntry({ entry: fullInstall, getRegistryEntry: registryWithRenamedEntry })
    ).toMatchObject({ format: 'llms.txt', sourceUrl: 'https://www.testmuai.com/llms.txt' })
  })

  it('leaves the install alone until the registry has the renamed entry', () => {
    expect(migrateRenamedEntry({ entry: oldInstall, getRegistryEntry: () => undefined })).toBeNull()
  })

  it('ignores slugs that were not renamed', () => {
    expect(
      migrateRenamedEntry({
        entry: { ...oldInstall, slug: 'stripe' },
        getRegistryEntry: registryWithRenamedEntry
      })
    ).toBeNull()
  })
})
