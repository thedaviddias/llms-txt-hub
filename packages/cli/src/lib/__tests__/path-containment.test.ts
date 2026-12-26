import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertPathContainment } from '../agents.js'

const parent = join(tmpdir(), 'llmstxt-root', '.agents', 'skills')

describe('assertPathContainment', () => {
  it('accepts a child of the parent on this platform', () => {
    expect(() => assertPathContainment(join(parent, 'lambdatest'), parent)).not.toThrow()
  })

  it('rejects a path that escapes the parent', () => {
    expect(() => assertPathContainment(join(parent, '..', 'outside'), parent)).toThrow(
      'Path traversal detected'
    )
  })

  it('rejects a sibling that only shares the parent prefix', () => {
    expect(() => assertPathContainment(`${parent}-evil`, parent)).toThrow('Path traversal detected')
  })

  it('rejects the parent itself', () => {
    expect(() => assertPathContainment(parent, parent)).toThrow('Path traversal detected')
  })
})
