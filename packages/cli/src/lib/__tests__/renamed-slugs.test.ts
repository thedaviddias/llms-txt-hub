import { describe, expect, it } from 'vitest'
import type { LockfileEntry, RegistryEntry } from '../../types/index.js'
import { findInstalledEntries, findInstalledSlug, resolveRenamedEntry } from '../renamed-slugs.js'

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
  webSlug: 'lambdatest-llms-txt',
  name: 'LambdaTest',
  llmsTxtUrl: 'https://www.lambdatest.com/llms.txt'
}

/**
 * Registry lookup that only knows the renamed TestMu AI entry.
 */
function registryWithRenamedEntry(slug: string): RegistryEntry | undefined {
  return slug === renamedEntry.slug ? renamedEntry : undefined
}

describe('resolveRenamedEntry', () => {
  it('points the old lambdatest install at the TestMu AI entry and keeps its slug', () => {
    expect(
      resolveRenamedEntry({ entry: oldInstall, getRegistryEntry: registryWithRenamedEntry })
    ).toEqual({
      registryEntry: renamedEntry,
      entry: {
        ...oldInstall,
        name: 'TestMu AI (Formerly LambdaTest)',
        format: 'llms.txt',
        sourceUrl: 'https://www.testmuai.com/llms.txt',
        etag: null,
        lastModified: null
      }
    })
  })

  it('keeps the cached ETag once the install already uses the new URL', () => {
    const followed: LockfileEntry = {
      ...oldInstall,
      name: renamedEntry.name,
      sourceUrl: renamedEntry.llmsTxtUrl
    }

    expect(
      resolveRenamedEntry({ entry: followed, getRegistryEntry: registryWithRenamedEntry })?.entry
    ).toEqual(followed)
  })

  it('falls back to llms.txt when the renamed entry has no llms-full.txt', () => {
    const fullInstall: LockfileEntry = {
      ...oldInstall,
      format: 'llms-full.txt',
      sourceUrl: 'https://www.lambdatest.com/llms-full.txt'
    }

    expect(
      resolveRenamedEntry({ entry: fullInstall, getRegistryEntry: registryWithRenamedEntry })?.entry
    ).toMatchObject({
      slug: 'lambdatest',
      format: 'llms.txt',
      sourceUrl: 'https://www.testmuai.com/llms.txt'
    })
  })

  it('leaves the install alone while the old slug is still in the registry', () => {
    expect(
      resolveRenamedEntry({
        entry: oldInstall,
        getRegistryEntry: slug =>
          slug === oldEntry.slug ? oldEntry : registryWithRenamedEntry(slug)
      })
    ).toBeNull()
  })

  it('leaves the install alone until the registry has the renamed entry', () => {
    expect(resolveRenamedEntry({ entry: oldInstall, getRegistryEntry: () => undefined })).toBeNull()
  })

  it('ignores slugs that were not renamed', () => {
    expect(
      resolveRenamedEntry({
        entry: { ...oldInstall, slug: 'stripe' },
        getRegistryEntry: registryWithRenamedEntry
      })
    ).toBeNull()
  })
})

describe('findInstalledEntries', () => {
  const newInstall: LockfileEntry = {
    ...oldInstall,
    slug: 'testmu-ai-formerly-lambdatest',
    name: 'TestMu AI (Formerly LambdaTest)',
    sourceUrl: 'https://www.testmuai.com/llms.txt'
  }

  it('finds the old install by its new slug', () => {
    expect(
      findInstalledEntries({ entries: [oldInstall], name: 'testmu-ai-formerly-lambdatest' })
    ).toEqual([oldInstall])
  })

  it('prefers the exact slug when both slugs are installed', () => {
    expect(
      findInstalledEntries({
        entries: [oldInstall, newInstall],
        name: 'testmu-ai-formerly-lambdatest'
      })
    ).toEqual([newInstall])
  })

  it('still finds an install by its slug or display name', () => {
    expect(findInstalledEntries({ entries: [oldInstall], name: 'lambdatest' })).toEqual([
      oldInstall
    ])
    expect(findInstalledEntries({ entries: [oldInstall], name: 'LambdaTest' })).toEqual([
      oldInstall
    ])
  })

  it('returns nothing for other names', () => {
    expect(findInstalledEntries({ entries: [oldInstall], name: 'stripe' })).toEqual([])
  })
})

describe('findInstalledSlug', () => {
  it('returns the new slug when it is installed', () => {
    expect(
      findInstalledSlug({
        slug: 'testmu-ai-formerly-lambdatest',
        isInstalled: slug => slug === 'testmu-ai-formerly-lambdatest' || slug === 'lambdatest'
      })
    ).toBe('testmu-ai-formerly-lambdatest')
  })

  it('finds an install kept under the old lambdatest slug', () => {
    expect(
      findInstalledSlug({
        slug: 'testmu-ai-formerly-lambdatest',
        isInstalled: slug => slug === 'lambdatest'
      })
    ).toBe('lambdatest')
  })

  it('returns undefined when neither slug is installed', () => {
    expect(
      findInstalledSlug({ slug: 'testmu-ai-formerly-lambdatest', isInstalled: () => false })
    ).toBeUndefined()
  })

  it('does not treat other installs as aliases', () => {
    expect(
      findInstalledSlug({ slug: 'stripe', isInstalled: slug => slug === 'lambdatest' })
    ).toBeUndefined()
  })
})
