import type { LockfileEntry, RegistryEntry } from '../types/index.js'

/**
 * Registry slugs that changed when a listing was renamed, keyed by the old slug.
 *
 * Lockfiles keep the slug and source URL from install time, so `update` uses this
 * list to move an existing install to the renamed registry entry.
 */
export const RENAMED_REGISTRY_SLUGS: ReadonlyMap<string, string> = new Map([
  ['lambdatest', 'testmu-ai-formerly-lambdatest']
])

export interface MigrateRenamedEntryInput {
  entry: LockfileEntry
  getRegistryEntry: (slug: string) => RegistryEntry | undefined
}

/**
 * Returns the lockfile entry moved to its renamed registry entry, or null when the
 * slug was not renamed or the loaded registry does not have the new entry yet.
 */
export function migrateRenamedEntry({
  entry,
  getRegistryEntry
}: MigrateRenamedEntryInput): LockfileEntry | null {
  const newSlug = RENAMED_REGISTRY_SLUGS.get(entry.slug)
  if (!newSlug) return null

  const registryEntry = getRegistryEntry(newSlug)
  if (!registryEntry) return null

  const fullUrl = entry.format === 'llms-full.txt' ? registryEntry.llmsFullTxtUrl : undefined
  const moved = {
    ...entry,
    slug: newSlug,
    name: registryEntry.name,
    etag: null,
    lastModified: null
  }

  return fullUrl
    ? { ...moved, format: 'llms-full.txt', sourceUrl: fullUrl }
    : { ...moved, format: 'llms.txt', sourceUrl: registryEntry.llmsTxtUrl }
}
