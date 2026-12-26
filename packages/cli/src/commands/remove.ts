import * as p from '@clack/prompts'
import pc from 'picocolors'
import { syncClaudeMd } from '../lib/context.js'
import { readLockfile, removeEntry } from '../lib/lockfile.js'
import * as logger from '../lib/logger.js'
import { matchesInstalledEntry } from '../lib/renamed-slugs.js'
import { removeFromAgents } from '../lib/storage.js'
import { track } from '../lib/telemetry.js'

/**
 * Remove an installed llms.txt skill from all agent directories.
 */
export async function remove(name: string): Promise<void> {
  if (!name) {
    logger.error('Please specify a name to remove')
    p.log.message('Usage: llmstxt remove <name>')
    process.exitCode = 1
    return
  }

  const projectDir = process.cwd()
  const lockfile = readLockfile(projectDir)

  // Find by slug or name, including a renamed listing kept under its old slug
  const entry = Object.values(lockfile.entries).find(installed =>
    matchesInstalledEntry({ entry: installed, name })
  )

  if (!entry) {
    logger.error(`"${name}" is not installed`)
    p.log.message('Run `llmstxt list` to see installed files')
    process.exitCode = 1
    return
  }

  // Confirmation prompt (skip in non-TTY)
  if (process.stdin.isTTY) {
    const shouldRemove = await p.confirm({
      message: `Remove ${entry.name} from all agent directories?`
    })

    if (p.isCancel(shouldRemove) || !shouldRemove) {
      p.cancel('Removal cancelled.')
      return
    }
  }

  try {
    removeFromAgents({ projectDir, slug: entry.slug })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.warn(`Failed to remove agent files for ${entry.name}: ${pc.dim(msg)}`)
  } finally {
    removeEntry({ projectDir, slug: entry.slug })
    syncClaudeMd(projectDir)
  }

  p.log.success(`Removed ${entry.name} from all agent directories`)

  track({ event: 'remove', skills: entry.slug })
}
