# Repository review guide: template

Each repository writes its own guide to `.claude/review-guide.md` and commits it, so that every reviewer and every session works from the same picture. The plugin never writes or overwrites it. Offer to write one after a review that found it missing, filled from what that review read; keep it short and factual, and replace every placeholder below.

Paths in the guide are relative to the repository. It is a map, not a snapshot: reviewers still read the current sources.

```markdown
# Repository review guide: <application name>

Read `AGENTS.md` / `CLAUDE.md`, `README.md`, <architecture notes, `openspec/config.yaml` if the repository uses OpenSpec> and `.claude/rules/dial-frontend/`. The plugin's review skill supplies the five quality axes and the DIAL gates; linus-code-review supplies intensity, English findings, severity and publication rules.

## Architecture and UI

- <What the application is: standalone or embedded in DIAL Chat (Quick App, Custom Viewer, visualizer); who serves it (its own server, the Chat BFF image, a static host); whether users sign in.>
- <Where runtime configuration comes from (for example the BFF's public client configuration), and which values must never be build-time or secret.>
- <Which modules sit at the application edge (API clients, host bridge, routing, storage) and which components must stay presentational.>
- <Content that mirrors something external (a CLI's `--help`, an API's schema) and how a mismatch is judged.>
- <The breakpoints in the Tailwind theme, the i18n key enum and messages file, and any documented UI exception.>

## Compatibility surfaces

What "do not break consumers" means here. Trace the ones the diff touches:

- **Accepted specs:** <where accepted requirements live, and what a deliberate change must add>.
- **Operator configuration:** <environment variables, client variables, their validation and what "not configured" does>.
- **Public URLs and links:** <routes, download paths, documentation links other sites own>.
- **Stored state:** <localStorage / sessionStorage keys, shared with which applications, and URL parameters that must not be stored>.
- **Host contract (embedded apps):** <connector role, namespace, messages the host relies on>.
- **Deployments:** <port, health route, image labels, CI jobs, and which older backend version new code can meet>.

## Verification

<The real `package.json` scripts: the focused ones and the final gate. What the build needs (assets, Git LFS, environment). Whether end-to-end tests exist and what mocked checks cannot prove.>

Do not run installs, formatters, fix-mode lint, code generation or migrations as part of a read-only review.

<The origin host: GitHub or GitLab, so which publication reference applies.>
```
