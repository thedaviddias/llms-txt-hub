import { describe, expect, it, vi } from 'vitest'
import { assertPathContainment } from '../agents.js'

// Exercise Windows resolution on Linux and macOS CI runners too.
vi.mock('node:path', async importOriginal => {
  const path = await importOriginal<typeof import('node:path')>()
  return { ...path.win32, default: path.win32 }
})

describe('Windows skill installation paths', () => {
  const parent = 'C:/project/.agents/skills'

  it('accepts a skill directory below the configured parent', () => {
    expect(() => assertPathContainment(parent + '/nuxt', parent)).not.toThrow()
  })

  it.each([parent, parent + '-other/nuxt', parent + '/../nuxt', 'D:/skills/nuxt'])(
    'rejects a path outside the child directories: %s',
    candidate => {
      expect(() => assertPathContainment(candidate, parent)).toThrow('Path traversal detected')
    }
  )
})
