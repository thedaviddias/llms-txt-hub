# Trusted assessment of direct GitHub submissions

## Review queue

Use these repository filters to focus on PRs that need a maintainer decision:

| View | Filter | Review action |
| --- | --- | --- |
| LLMS: Manual review | `repo:thedaviddias/llms-txt-hub is:pr is:open label:"needs:manual-review" sort:created-asc` | Read the decision card and resolve the stated blocker. A rerun preserves the manual veto. |
| LLMS: Standard review | `repo:thedaviddias/llms-txt-hub is:pr is:open label:"lane:standard" sort:created-asc` | Review code, modified content, and mixed changes using the diff and checks. |
| LLMS: Blocked | `repo:thedaviddias/llms-txt-hub is:pr is:open label:"status:blocked" sort:created-asc` | Identify missing prerequisites or content problems before spending time on approval. |

In the [GitHub PR dashboard](https://github.com/pulls), create a view for each
query and save it under the name above. These are personal GitHub preferences;
committing this runbook does not create them. Labels can overlap and can be
missing on older PRs, so periodically check the full open PR list too.

Direct queue links also work without saved views:
[Manual review](https://github.com/thedaviddias/llms-txt-hub/pulls?q=is%3Apr+is%3Aopen+label%3A%22needs%3Amanual-review%22+sort%3Acreated-asc),
[Standard review](https://github.com/thedaviddias/llms-txt-hub/pulls?q=is%3Apr+is%3Aopen+label%3A%22lane%3Astandard%22+sort%3Acreated-asc),
[Blocked](https://github.com/thedaviddias/llms-txt-hub/pulls?q=is%3Apr+is%3Aopen+label%3A%22status%3Ablocked%22+sort%3Acreated-asc).

## Workflow triggers and large queues

PR Review runs with the normal fork approval policy. PR Metadata uses an empty
permission set for edits, labels and ready-for-review events. The trusted label
and intake workflows run when either workflow is requested. The assessment runs
on completion. All three load code from main and match the originating repository,
branch and commit to one open PR. Unbound runs cannot select a different PR or
start a full scan. A metadata event never substitutes for a passing PR Review.

Single-PR assessments and manual full scans share one write queue. A new
request waits for the active run to finish updating its review cards. GitHub
[queues up to 100 pending jobs](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idconcurrency).
After a burst, check for cancelled runs and retrigger affected PRs individually.

When more than 300 PRs are open, the automatic duplicate check fails closed.
For a larger backlog, dispatch **Audit open submissions** on main. It reads up
to 5,000 open heads, fetches Git objects without checking out contributor code
and runs the shared assessment for individual regular website files. It
performs Web Risk and resource checks and saves a two-day JSONL report with
commit IDs and reason codes. The audit has no write permissions and does not
sign, approve, comment or merge. A resource pass alone cannot establish
uniqueness, compatibility with main or approval. Recheck the head, publication
policy, duplicates and CI before acting. For partial runs, compare the report
against the current open list and treat missing entries as unreviewed.

## Submission review card

After analysis, the trusted scanner builds a card containing the assessed head
SHA, actual merge outcome and reason, CI and guideline status, both duplicate
results, and parsed new-entry fields with website/resource links. The card uses
the existing assessment evidence; it does not relax any merge gate or fetch
additional contributor resources. Missing duplicate evidence explicitly means
not evaluated or unavailable, never unique. Modified and mixed changes link to
the diff rather than presenting new-entry fields.

Non-dry-run execution in GitHub Actions upserts one `github-actions[bot]` comment
marked `<!-- pr-review-decision-card -->`. The separate structural intake comment
remains managed by PR Intake. The publisher paginates comments, updates the
oldest matching bot-owned card, leaves contributor comments untouched, and skips
identical content. It refreshes the PR head immediately before writing and skips
outdated heads. Before a merge attempt, the scanner must confirm a
PR-specific plan on the current commit. A failed or stale write stops the
attempt. The scanner then refreshes the merge gates and updates the card with
the outcome. Subsequent pushes or check changes can invalidate that snapshot. A scan that fails before producing evidence still uses the
existing failure labels and logs; it cannot publish a new card.

Contributor text is bounded and escaped, credential-bearing and non-HTTP links
are suppressed, and raw MDX bodies and assessment signatures are excluded.
Parsed fields can be displayed when policy assessment is blocked, but are never
used as substitute authorization evidence.

`pnpm review:dry-run -- --pr 123 --json` includes the Markdown in each analyzed
PR's `reviewCard` field and performs no comment writes, even inside Actions.
Once these changes reach `main`, subsequent trusted workflow runs publish cards.
Do not run the non-dry-run scanner merely to preview cards: it also applies
labels and may merge eligible PRs.

The trusted `Auto-merge MDX Entry PRs` workflow enables `--assess-direct` in its
validation step. This permits a direct GitHub submission to receive an in-memory
assessment signature after the same full submission policy used by the web form
passes. The workflow checks out `main`, reads contributor content as bounded data
from its immutable head, and never executes the contributor's code with secrets.

Candidate parsing, signature verification, and both duplicate readers share a
100,000-byte-bounded data-only YAML parser using `js-yaml`'s `JSON_SCHEMA`.
Opening and closing frontmatter fences must be exact `---` lines, with LF or
CRLF line endings. Language selectors such as `---javascript` and `---js`,
JavaScript YAML tags, and malformed/missing fences are rejected without invoking
an executable parser. The Markdown body remains unchanged for canonicality and
exact-byte signature checks.

## Eligibility and provenance

Direct assessment requires all of these conditions before making outbound
assessment requests:

- The immutable manifest contains exactly one added website MDX file and passes
  the existing structural classification; the PR is open, ready, and mergeable.
- The PR body has neither an `llms-hub-submission` nor an `llms-hub-assessment`
  marker, including malformed markers. Bodies larger than 100,000 characters are
  also excluded.
- No `needs:manual-review` label is present. Unavailable label state is a veto.
- The trusted `PR Review` workflow has succeeded for the exact PR, head, and base.
- The checked-out trusted base matches both the current `main` and the PR base.
- `SUBMISSION_ASSESSMENT_SIGNING_SECRET` is available and valid.
- The immutable MDX file includes a valid calendar date in `publishedAt` using
  `YYYY-MM-DD`. Dates added only to a CI working copy cannot satisfy this check.
- The MDX body is empty or follows the shared canonical submission body format.
  Unrecognized body content and executable MDX require maintainer review.

Only a strict `auto_publish` / `passed` assessment with the current policy and
fresh safe Web Risk evidence for the homepage, llms.txt, and optional llms-full.txt
can be signed. Provider failures, incomplete or stale evidence, retry results,
and manual outcomes cannot authorize publication.

The signature uses the existing HMAC format and secret. It binds repository,
PR number, exact head, MDX path and byte hash, normalized URLs, policy, decision,
and timestamps. Its lifetime ends no later than the oldest provider check's
freshness window. It is never written into the PR body, comments, labels, JSON
reports, or a local file.

Existing web-signed submissions keep their existing verification and reassessment
path. A missing, invalid, forged, or expired web attestation never falls back to
direct signing. Manual and shadow web submissions remain excluded by their
submission marker and manual review veto. Existing manual review labels are
preserved; upgrading this workflow does not remove those labels from older PRs.

## Final merge authorization

Both lanes still require complete duplicate checks against the trusted base and
open PRs. A label or command flag cannot authorize a merge by itself.

Immediately before merging, automation refreshes the current base, exact-head
trusted review, immutable manifest, and open-PR duplicates. It then reads the
latest mutable PR once. Direct submissions must still have the original PR body
byte-for-byte, the same head repository, head SHA and base, no web provenance
markers, no manual veto, and an open, ready, mergeable state. The in-memory
signature is verified again against the exact MDX bytes, and the original fresh
assessment must still be within its allowed lifetime. Any changed or unavailable
gate skips the merge. The merge request includes the expected head SHA.

## Read-only verification

The local CLI does not enable direct assessment by default. To inspect the opted-in
path from a trusted checkout with the required existing credentials and
`TRUSTED_BASE_SHA` configured:

```sh
pnpm review:dry-run -- --assess-direct --pr 123 --json
```

Dry-run may call GitHub read APIs, read the local trusted base, and perform the
outbound assessment. It computes label and merge plans without creating labels,
editing PRs, posting comments, or merging. The ephemeral signature is discarded
when the process exits.

Missing or pending trusted CI and a moved/unavailable base remain waiting
conditions. Missing signing credentials, noncanonical content, web provenance
without a valid signature, failed policy/provider checks, and unconfirmed
uniqueness remain fail-closed. Consult `guidelineReasons` alongside the merge
reason to distinguish missing prerequisites from policy rejection. A transient
failure can leave `needs:manual-review`; rerunning does not remove that veto.

Run the regression suite with `pnpm test:repo`. It includes exact-byte signature
binding, marker fallback rejection, freshness/provider gates, mutable final-read
checks, and a CLI dry-run test using the real assessment policy with recorded
read-only GitHub commands and simulated network evidence.

This runbook extends the direct-GitHub intake behavior described in the original
[trusted submission design](../superpowers/specs/2026-08-01-trusted-automatic-submissions-design.md).
The web publisher's signature ownership and manual/shadow behavior remain as
specified there.
