import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { assessSubmission, parseSubmissionFrontmatter } from './pr-backfill-dry-run.ts'

interface Head {
  number: number
  sha: string
}

/**
 * Read bounded Git object data without a shell or a contributor checkout.
 */
const git = (...args: string[]) =>
  execFileSync('git', args, {
    maxBuffer: 512_000,
    timeout: 10_000,
    stdio: ['ignore', 'pipe', 'ignore']
  })

/**
 * Accept a single regular MDX blob from a NUL-delimited raw diff.
 */
export function websiteBlob(diff: string): string | undefined {
  const parts = diff.split('\0')
  if (
    parts.length !== 3 ||
    parts[2] !== '' ||
    !/^packages\/content\/data\/websites\/[^/\r\n]+\.mdx$/.test(parts[1] ?? '')
  )
    return
  return /^:(?:000000|100644) 100644 [a-f0-9]{40} ([a-f0-9]{40}) [AM]$/.exec(parts[0] ?? '')?.[1]
}

/**
 * Assess one immutable PR head and retain only policy evidence codes.
 */
async function review(head: Head, base: string) {
  try {
    const blob = websiteBlob(
      git(
        'diff',
        '--raw',
        '-z',
        '--no-abbrev',
        '--no-renames',
        '--no-ext-diff',
        `${base}...${head.sha}`,
        '--'
      ).toString()
    )
    if (!blob) return { status: 'manual_scope' }
    const length = Number(git('cat-file', '-s', blob).toString())
    if (!Number.isSafeInteger(length) || length < 1 || length > 100_000)
      return { status: 'invalid_size' }
    const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      git('cat-file', 'blob', blob)
    )
    const frontmatter = parseSubmissionFrontmatter(content)
    const result = await assessSubmission({ frontmatter })
    return {
      status: result.decision === 'auto_publish' ? 'resources_passed' : result.decision,
      reason: result.reasonCode,
      checkedAt: result.checkedAt,
      evidence: result.evidence.map(item => ({
        resource: item.resource,
        reason: item.reasonCode,
        code: item.details?.statusCode,
        reputation: item.details?.providerStatus,
        rule: item.details?.evidenceId
      }))
    }
  } catch {
    return { status: 'manual_unavailable' }
  }
}

/**
 * Validate the queue snapshot and limit simultaneous network inspections.
 */
async function audit() {
  const base = git('rev-parse', 'HEAD').toString().trim()
  const heads: Head[] = JSON.parse(readFileSync('queue-heads.json', 'utf8'))
  if (
    !Array.isArray(heads) ||
    heads.length > 5000 ||
    heads.some(
      h =>
        !Number.isSafeInteger(h.number) ||
        h.number < 1 ||
        typeof h.sha !== 'string' ||
        !/^[a-f0-9]{40}$/.test(h.sha)
    )
  )
    throw new Error('Invalid PR snapshot')
  let completed = 0
  writeFileSync('queue-results.jsonl', '')
  /**
   * Drain remaining heads and save each result before taking another entry.
   */
  const worker = async () => {
    let head = heads.shift()
    while (head) {
      const result = await review(head, base)
      writeFileSync(
        'queue-results.jsonl',
        `${JSON.stringify({ number: head.number, sha: head.sha, base, ...result })}\n`,
        { flag: 'a' }
      )
      if (++completed % 100 === 0) process.stdout.write(`Reviewed ${completed} heads\n`)
      head = heads.shift()
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) void audit()
