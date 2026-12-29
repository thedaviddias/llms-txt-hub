import type { LockfileEntry, RegistryEntry } from '../types/index.js'

/**
 * Registry slugs that changed when a listing was renamed, keyed by the old slug.
 *
 * Lockfiles keep the slug and source URL from install time, so `update` uses this
 * list to find the renamed registry entry for an existing install, and other
 * commands use it to find an install kept under the old slug.
 */
export const RENAMED_REGISTRY_SLUGS: ReadonlyMap<string, string> = new Map([
  ['lambdatest', 'testmu-ai-formerly-lambdatest']
])

/**
 * Input for {@link findInstalledEntries}.
 */
export interface FindInstalledEntriesInput {
  entries: LockfileEntry[]
  name: string
}

/**
 * Returns the installs a command was asked for by name. An exact slug wins, then the
 * display name, and only then the new slug of a renamed listing still installed under
 * its old slug. Matched entries keep their original slug, so their files and links stay
 * where they are.
 */
export function findInstalledEntries({
  entries,
  name
}: FindInstalledEntriesInput): LockfileEntry[] {
  const bySlug = entries.filter(entry => entry.slug === name)
  if (bySlug.length > 0) return bySlug

  const byName = entries.filter(entry => entry.name.toLowerCase() === name.toLowerCase())
  if (byName.length > 0) return byName

  return entries.filter(entry => RENAMED_REGISTRY_SLUGS.get(entry.slug) === name)
}

/**
 * Input for {@link findInstalledSlug}.
 */
export interface FindInstalledSlugInput {
  slug: string
  isInstalled: (slug: string) => boolean
}

/**
 * Returns the slug a registry entry is installed under, or undefined when it is not
 * installed. `update` keeps a renamed listing under its old slug, so commands that
 * check for an install use this to find it instead of adding a second copy.
 */
export function findInstalledSlug({
  slug,
  isInstalled
}: FindInstalledSlugInput): string | undefined {
  const oldSlugs = [...RENAMED_REGISTRY_SLUGS]
    .filter(([, newSlug]) => newSlug === slug)
    .map(([oldSlug]) => oldSlug)
  return [slug, ...oldSlugs].find(isInstalled)
}

/**
 * Input for {@link resolveRenamedEntry}.
 */
export interface ResolveRenamedEntryInput {
  entry: LockfileEntry
  getRegistryEntry: (slug: string) => RegistryEntry | undefined
}

/**
 * An install matched to the registry entry of its renamed listing.
 */
export interface ResolvedRenamedEntry {
  /** The install under its original slug, pointed at the renamed listing's current URL */
  entry: LockfileEntry
  /** The renamed listing's registry entry */
  registryEntry: RegistryEntry
}

/**
 * Finds the renamed registry entry for an install saved under an old slug.
 *
 * The install keeps its slug, so its files, agent links and CLAUDE.md reference stay
 * where they are; only its name, format and source URL follow the renamed entry.
 * Returns null when the slug was not renamed, the old slug is still in the registry,
 * or the loaded registry does not have the new entry yet.
 */
export function resolveRenamedEntry({
  entry,
  getRegistryEntry
}: ResolveRenamedEntryInput): ResolvedRenamedEntry | null {
  const newSlug = RENAMED_REGISTRY_SLUGS.get(entry.slug)
  if (!newSlug || getRegistryEntry(entry.slug)) return null

  const registryEntry = getRegistryEntry(newSlug)
  if (!registryEntry) return null

  const fullUrl = entry.format === 'llms-full.txt' ? registryEntry.llmsFullTxtUrl : undefined
  const sourceUrl = fullUrl ?? registryEntry.llmsTxtUrl
  // A cached ETag only applies to the URL it came from
  const sameUrl = sourceUrl === entry.sourceUrl

  return {
    registryEntry,
    entry: {
      ...entry,
      name: registryEntry.name,
      format: fullUrl ? 'llms-full.txt' : 'llms.txt',
      sourceUrl,
      etag: sameUrl ? entry.etag : null,
      lastModified: sameUrl ? entry.lastModified : null
    }
  }
}
