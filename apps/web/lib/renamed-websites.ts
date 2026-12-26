/**
 * Website listings whose slug changed when they were renamed, keyed by the old slug.
 *
 * Favorites are stored as slugs, so the web redirect alone does not carry them over.
 * Stored favorites are mapped through this list when they are loaded or synced.
 */
export const RENAMED_WEBSITE_SLUGS: ReadonlyMap<string, string> = new Map([
  ['lambdatest-llms-txt', 'testmu-ai-llms-txt']
])

/**
 * Returns the current slug for a website, following a rename if there was one.
 */
export function resolveRenamedWebsiteSlug(slug: string): string {
  return RENAMED_WEBSITE_SLUGS.get(slug) ?? slug
}

/**
 * Maps renamed slugs in a list of favorites to their current slug and drops duplicates.
 */
export function migrateRenamedWebsiteSlugs(slugs: string[]): string[] {
  return Array.from(new Set(slugs.map(resolveRenamedWebsiteSlug)))
}
