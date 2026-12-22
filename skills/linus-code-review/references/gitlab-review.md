# GitLab review delivery

Read this when preparing or publishing a review of a GitLab merge request. Use
`glab` (`glab api` reaches every endpoint below) or an available GitLab tool.
The paths are relative to `projects/<id>/merge_requests/<iid>`, where `<id>` is
the numeric project ID or the URL-encoded path of the project that holds the
merge request; inside its checkout `glab api projects/:id/...` fills it in.

GitLab has no single review object with an event. A review is a set of draft
notes published together, so the reviewers get one notification, plus an
optional approval.

## Prepare before writing to GitLab

1. Confirm that publishing is within the request ("Scope and delivery" in
   `SKILL.md`): a merge request is published only when the user asked for it.
2. Resolve the host and project from the merge request URL, not from a
   checkout's `origin`, which may be a fork. Check `glab auth status` for that
   host. Without a session, keep the review local and say so.
3. Read the merge request (`GET` the base path): `state`, `draft`, `author`,
   `source_branch`, `target_branch`, `sha` and `diff_refs` (`base_sha`,
   `start_sha`, `head_sha`). Read `GET /versions` when the diff refs are
   missing; the newest version has the same three commits.
4. Read every page of `GET /diffs`. A file with `too_large` or `collapsed` set
   has no usable patch there: read it from Git at `head_sha` and say so if you
   could not. Read `GET /discussions` to avoid repeating open findings.
5. Read `GET /draft_notes`. Drafts that are already there belong to the user:
   never publish, edit, or delete them, and note their IDs.
6. Prepare the English summary and the validated findings locally, in a
   temporary directory outside tracked source, as JSON files written by a
   serializer. Publish BLOCKER, MAJOR, and useful MINOR findings; omit NIT.
7. Re-read the merge request immediately before publishing. If `sha` changed,
   review the new delta and revalidate every anchor and the verdict. Stop for
   a merged or closed merge request unless the user asked for a retrospective
   review.

## Anchor a finding

A position names the three commits of the reviewed diff and one line:

```json
{
  "note": "<complete English finding>",
  "position": {
    "position_type": "text",
    "base_sha": "<diff_refs.base_sha>",
    "start_sha": "<diff_refs.start_sha>",
    "head_sha": "<diff_refs.head_sha>",
    "old_path": "<path before the change>",
    "new_path": "<path after the change>",
    "new_line": 42
  }
}
```

- An added line takes `new_line` only, a removed line `old_line` only, and an
  unchanged line inside the diff takes both.
- `old_path` and `new_path` are equal unless the file was renamed.
- Anchor to one line. A finding about a range names the range in its text.
- A finding without a valid anchor goes into the summary. Do not attach it to
  an unrelated line or drop it.

Every placeholder and number above is an example, not a default.

## Publish and verify

1. Create one draft note per finding and one, without `position`, for the
   summary:

   ```sh
   glab api --method POST "projects/${review_project}/merge_requests/${review_iid}/draft_notes" --input "$draft_file"
   ```

   Record each returned `id`. A draft is visible only to the user until it is
   published.

2. Publish them together:
   - when step 5 found no other drafts, `POST /draft_notes/bulk_publish`, which
     publishes every draft the user has on the merge request;
   - otherwise publish only the recorded ones, each with
     `PUT /draft_notes/<draft id>/publish`.
3. Verify by reading back: `GET /draft_notes` no longer lists the recorded
   IDs, and `GET /discussions` holds the summary and each finding at its
   position, written by the current account. Count those, not the findings you
   prepared.
4. Approve (`POST /approve` with the reviewed `sha`) only when the user asked
   for an approval, there are no blockers, and the verification is sufficient.
   GitLab has no change request to submit here: a blocking verdict is the
   merge-blocker line of the summary. Never unapprove, merge, resolve
   discussions, or change reviewers.

On a timeout or an unclear answer, read the drafts and discussions before any
retry, so that nothing is posted twice. When a position is rejected, refresh
the diff refs, correct the anchor or move the finding into the summary, and
retry once. Delete only drafts that this run created and could not publish.
On an authentication or permission failure, keep the English draft and report
the actual error. Do not claim publication, change the account, or retry
indefinitely.

## Final response to the user

Only after the verification, reply with this receipt, translated into the
user's language (the review on GitLab remains entirely English):

```text
The review is published in English as comments: [<merge request URL>](<URL of the summary note>)
It has <N> inline comments and a summary. The author and the other reviewers can see them now.
```

Use the actual URL and count, with the correct singular or plural form. Add
`The merge request is approved.` only when the approval was requested and
went through. Do not assert that notifications were delivered or read.

If anything is still a draft, was rejected, or could not be verified, do not
use the success template. Give the actual state, the IDs of the drafts that
remain, and the English review.
