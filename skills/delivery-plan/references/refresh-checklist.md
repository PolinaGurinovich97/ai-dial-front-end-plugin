# Refresh checklist

Run what applies and skip a repository the plan does not name. Use `git -C ../<repo>` for siblings and never switch their branches. Fetch before reading remote refs.

## This repository

```sh
git fetch -q origin --tags
git log --oneline origin/<default> -15          # merges carry "See merge request …!N" or "(#N)"
git log -1 --format=%B <merge-sha>              # the MR or PR number of a merge
git for-each-ref --sort=-committerdate --format='%(refname:short) | %(committerdate:relative) | %(subject)' refs/heads refs/remotes/origin | head
git log --oneline origin/<release-branch> -5; git tag --sort=-creatordate | head -3
git worktree list                               # backport or side work in progress
git status -sb                                  # the user's current branch; warn if it is merged
```

- OpenSpec: `ls openspec/changes` (still open) and `openspec/changes/archive/` (finished). For a finished change, `grep -n '\- \[ \]' <archive>/tasks.md` lists the tasks left open, such as browser checks.
- Backport candidates: the commits on the default branch since the release branch's last tag.

## Sibling repositories and upstream

```sh
git -C ../<repo> fetch -q origin --tags
git -C ../<repo> log --oneline origin/<branch> -5 -- <paths the plan depends on>
git -C ../<repo> log origin/<branch> --oneline --grep '(#<pr>)'      # landed on that line?
git -C ../<repo> tag --contains <sha>                                # in which tags?
git -C ../<repo> grep -n '<field>' origin/<branch> -- '<file glob>'  # a requested field exists?
```

## GitHub and GitLab

```sh
gh pr list --repo <owner/repo> --author @me --state all --limit 10
gh pr view <n> --repo <owner/repo> --json state,mergedAt,baseRefName,files,body
gh issue view <n> --repo <owner/repo> --json state,comments,closedByPullRequestsReferences
```

- Linked PRs of an issue: GraphQL `timelineItems(itemTypes:[CROSS_REFERENCED_EVENT,CONNECTED_EVENT])`.
- GitLab without a `glab` token for the host: read merges from `git log` ("See merge request …!N"). Say that MR pages, pipelines and open MRs were not checked.

## Packages

```sh
npm view <package> dist-tags --json
npm view <package> time --json | tail -5
```

## Page designs

When the plan has `design/` and a step that builds a page was merged, render that page from the default branch and compare it with its picture ([page designs](page-designs.md)). Note what differs in the step's row or notes. Delete pictures of finished steps only together with the whole direction, because later steps refer to the same look.

## Report

For each repository or team: the head, the new tags, what landed (with ids), what is open, and what you could not check. Then write the plan updates and the run order.
