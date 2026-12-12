# Pipeline review mode

Use this mode when the review runs in CI, a scheduled bot, or any non-interactive automation. Keep the normal review axes and gates, but make the result deterministic and machine-readable.

## Scope

- Review only the PR or diff scope. Do not fail the pipeline for pre-existing issues unless the PR worsens them or makes them newly reachable.
- Read full changed files for context, but point findings at changed lines whenever possible.
- Do not run `build` targets from the review job; build evidence comes from dedicated CI jobs. Run only non-build checks (typecheck, lint, test) when the pipeline asks for them.
- Separate review from publishing: the review step produces the JSON artifact below; a later publishing step posts comments from it.

## Output artifact

Emit one JSON object:

```json
{
  "verdict": "pass | warn | fail",
  "summary": "Short human-readable summary.",
  "findings": [
    {
      "severity": "critical | required | warning | nit | optional | fyi",
      "category": "requirements | correctness | readability | architecture | security | performance | ui-kit | i18n | accessibility | responsive | embedded | tests | documentation | verification",
      "file": "path/from/repo/root",
      "line": 123,
      "side": "RIGHT | LEFT",
      "startLine": null,
      "startSide": null,
      "anchorable": true,
      "message": "Full review comment body.",
      "blocking": true
    }
  ],
  "requirements": [
    {
      "id": "AC-1",
      "text": "The criterion as written in its source.",
      "source": "pr-description | issue | openspec | design-doc | derived",
      "status": "met | partial | missing | needs-person",
      "code": "path/from/repo/root:123",
      "tests": ["src/feature/tests/Feature.spec.tsx > it name"],
      "failsOnBase": "yes | no | not-run"
    }
  ],
  "verification": [
    {
      "command": "npm test",
      "status": "passed | failed | skipped",
      "reason": "Only for failed or skipped, or notable context."
    }
  ],
  "topLevelComment": "Markdown summary suitable for a PR conversation comment."
}
```

- `verdict: "fail"` when any finding is blocking or a required verification command failed; `"warn"` for non-blocking risks or skipped verification only; `"pass"` when there are no blocking findings and verification is green or covered by trusted CI.
- `file`, `line`, `side`, `startLine`, and `startSide` follow GitHub's pull request review comment fields. Use `side: "RIGHT"` for added lines and `"LEFT"` only for removed lines. Use `startLine`/`startSide` only for multi-line comments; otherwise `null`.
- `anchorable: true` only when the line is in the PR diff. Otherwise set `false`, keep best-effort `file`/`line`, and include the finding in `topLevelComment`.
- Every finding has a non-empty `message` with the full comment body.
- `requirements` has one entry per criterion from [Requirements](../SKILL.md#2-requirements). `failsOnBase` is `not-run` when the run against the base was skipped; list that run in `verification` as `skipped` with its reason. The `topLevelComment` includes the requirements table.
- The run against the base needs the base commit. With a shallow checkout, fetch it (`git fetch --depth=1 origin <base sha>`) or use `fetch-depth: 0`.

## Fail rules

Fail the pipeline for:

- Any `critical` or `required` finding.
- A failing typecheck, lint, or test command run by this job.
- Implementation that materially diverges from its linked spec or task artifact.
- A behavior change with no acceptance criteria in the PR description, linked issue, or spec.
- A criterion that is `missing` or `partial`, or `met` with no test where a test can reach it.
- A test that passes on the base and is the only proof of a criterion.
- An untranslated user-visible string, a hand-rolled control the kit ships, a hard-coded color or font size, or a new legacy `Dial*` component on an added line, once verified.
- For embedded apps: a raw `postMessage` listener, a `'*'` host origin in a production path, or a secret sent through the frame.
- Security, authorization, secret exposure, data loss, or a broken public contract.

Do not fail for `nit`, `optional`, or `fyi`. Use `warning` for non-blocking risk.

## Publishing comments

- Post inline comments only for `critical`, `required`, and high-signal `warning` findings with `anchorable: true`. Do not post `nit` inline unless configured.
- Always post one top-level comment. When everything is good, post a short positive summary rather than staying silent; otherwise summarize the verdict, blocking and non-blocking counts, and verification status.
- The publishing step adds the PR head SHA as `commit_id`. If GitHub rejects an inline comment because the line is not in the diff, retry once as a top-level entry and log it as not anchored.
