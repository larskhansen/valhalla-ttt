# RiderPanel

## Project language

Write all project documentation and user-facing interface text in English, including labels, help text, and messages.

## Git workflow

Never push to GitHub. The project owner handles all pushes.

## Project layout

- Work in `www`, the npm project and Docker build context. The App Router files live in `src/app`. Keep top-level page styles in `src/app/page.module.css` and route handlers under `src/app/api`.
- Give each component TSX file outside the App Router its own folder under `src/components` and a colocated CSS module. Put CSS shared by the page and components in `src/styles/shared.module.css`. Check the CSS cascade at the 470 px and 570 px breakpoints when moving rules. The global `button, input` font reset takes precedence over a selector with zero specificity.
- The timer and Copenhagen date calculations are in `src/lib/rotation.ts`. Preserve the timestamp-based rotation when the page reloads or the clock catches up. The sound scheduler lives with the ride panel. Browsers require a user gesture to enable sound, and the scheduler must cancel pending cues when the pull deadline changes.

## Teams and MariaDB

- Run Docker Compose from `docker`. The web service loads `MARIADB_*` from `docker/.env` and `docker/.env.local`, with the latter taking precedence. Terminal development loads the files next to `package.json`. Keep database connection values in local environment files or runtime environment variables. Exclude local environment files from source control and the Docker build context.
- Preserve the team revision check and the write transaction when changing how rotations are saved. The API returns the latest team with HTTP 409 when a client submits an outdated revision.
- Legacy browser storage belongs to its original origin. Preserve the retry key for the import and retain the original browser copy. Apply pending SQL migrations to the Synology database with a database administrator account.

## Verification

- Use `npm run prettier && npm run lint` and `npm test`. ESLint requires arrow functions and braces on control flow.
- Jest uses the Next.js adapter and runs the API tests with a mocked data layer. Register the mock before loading the route modules with `jest.requireActual` so they pick up the mock under the Next.js transformer.
- Run `docker build -f docker/Dockerfile .` to verify the container build. The Dockerfile runs lint and Jest before the Next.js standalone build. The runtime stage copies the standalone server, static assets and `public`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
