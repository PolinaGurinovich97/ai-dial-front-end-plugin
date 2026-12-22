# GitHub review delivery

Read this when preparing or publishing a GitHub PR review. Use `gh` or an
available GitHub tool that supports a review with inline comments. Do not
substitute a conversation comment for a submitted review with a verdict.

## Prepare before writing to GitHub

1. Confirm that publishing is within the request ("Scope and delivery" in
   `SKILL.md`). Once authorized, proceed without redundant confirmation.
2. Resolve and record the actual base repository, PR number, head SHA, current
   account, author, and open/draft state. Use paginated reviews, threads, and
   changed files. Take every number, URL, and count from this PR's responses.
3. Prepare the entire English summary and validated inline comments locally
   in a temporary directory outside tracked source. Keep real newlines in a
   JSON payload; use a JSON serializer, not shell string interpolation.
4. Select the event using the table below. The default is `COMMENT` with the
   verdict stated in the body. For one's own PR, GitHub cannot submit
   Approve/Request changes at all: submit Comment and report that status.
5. Anchor each comment to the current diff with `path`, `line`, `side`, and
   optionally `start_line`/`start_side`. `RIGHT` uses head line numbers; `LEFT`
   uses base line numbers for removed code. Use short relevant ranges. File
   line numbers are not legacy diff `position` values.
6. Put findings without valid diff anchors in the review body. Do not attach
   them to unrelated lines or silently drop them. Publish high-signal BLOCKER,
   MAJOR, and useful MINOR comments; omit NIT inline comments.
7. Re-fetch PR head and state immediately before submission. If the head
   changed, review the new delta and revalidate all comments, verdict, and
   applicable test evidence before publishing. Stop for a closed/merged PR
   unless the user explicitly requested a retrospective publication.

| Request and evidence                                                    | Request event     | Returned state      | Receipt status  |
| ----------------------------------------------------------------------- | ----------------- | ------------------- | --------------- |
| No verdict requested (the default), a draft PR, or incomplete evidence  | `COMMENT`         | `COMMENTED`         | Comment         |
| The user asked to block, and there is a confirmed merge blocker         | `REQUEST_CHANGES` | `CHANGES_REQUESTED` | Request changes |
| The user asked to approve, with no blockers and sufficient verification | `APPROVE`         | `APPROVED`          | Approve         |

A requested verdict that the evidence does not support is not submitted:
publish Comment and say why. The summary always ends with the merge-blocker
line from `SKILL.md`, whatever the event.

Blocking findings in a comment review must still be explicit in the body. A draft PR's state and an unpublished pending review are different things.

## Submit one review and verify it

Use the [GitHub reviews API](https://docs.github.com/en/rest/pulls/reviews)
or an equivalent tool operation. A creation payload contains:

```json
{
  "commit_id": "<reviewed-head-sha>",
  "event": "COMMENT",
  "body": "<complete English review summary>",
  "comments": [
    {
      "path": "<changed-path>",
      "line": 42,
      "side": "RIGHT",
      "body": "<complete English finding>"
    }
  ]
}
```

The event and every placeholder above are examples, not defaults or facts.
For `gh`, with validated values in `review_repo`, `review_pr`, and an absolute
`review_payload` path, submit the serialized file:

```sh
gh api --method POST "repos/${review_repo}/pulls/${review_pr}/reviews" --input "$review_payload"
```

Supply `event` explicitly. Omitting it leaves a pending review that is not
published. Do not create separate conversation comments duplicating the body.

After a successful response, record its review ID, `html_url`, `commit_id`,
`state`, and `submitted_at`. Fetch that review and paginate
`GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}/comments`.
Verify the actual state, nonempty English body, reviewed SHA, and that the
expected comments belong to that review. Count those comments, not all PR
comments and not the number of locally proposed findings. If the head moved
after submission, disclose which SHA was reviewed; do not imply new code was
covered or automatically submit a second review.

On a timeout/ambiguous result, inspect reviews from the current account for
the same SHA/body and compare comments before any retry. If success or failure
cannot be established, stop and report the uncertainty to avoid duplicates.
For a definite anchor validation failure, refresh the diff, correct anchors
or move unanchorable findings to the body, and retry once after verifying that
no review was created. Preserve/reconcile any existing pending review; never
delete or submit unrelated user drafts. On authentication/permission or other
failure, retain the English draft and report the actual error. Do not claim
publication, change account, or retry indefinitely.

## Final response to the user

Only after confirmed submission and comment verification, reply with this
receipt, translated into the user's language (the review on GitHub remains
entirely English):

```text
The review is published in English with the status **Comment**: [<review_url>](<review_url>)
It has <N> inline comments and a summary. The PR author and the other reviewers can see them now.
```

Use the actual returned URL and comment count. Replace `Comment` with
`Approve` or `Request changes` when that is the submitted state. Use the correct
singular or plural form; for zero comments say `It has a summary and no
inline comments. The PR author and the other reviewers can see it now.`
Do not assert
that notifications were delivered or that anyone has already read the review.

If the result is pending, draft-only, rejected, only partly verified, or the
submission is uncertain, do not use the success template. Give the actual
state and limitation, and provide the English draft or known review link.
For an unpublished draft use `The review is prepared in English but not
published.` followed by the draft location/content and any requested next step.
