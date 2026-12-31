# Do-it

Do-it is a personal learning planner. Keep your goals in sight, choose what to work on today, and look back at what you actually finished.

[Open Do-it](https://do-it.sulthonkk-do-it.workers.dev) · [Run locally](#run-locally)

![Do-it Home showing three learning goals, a weekly date picker, and today's checklist](assets/home.png)

## How it works

- **Home** — Add a task with just a title. Pick a day, reorder your checklist, or keep undated tasks in the Inbox.
- **Goal Board** — Give a goal a cover, a reason, and an optional target date. Break it into milestones and link tasks or a YouTube lesson. Playback resumes from your saved position.
- **Calendar** — Filter by goal and see plans, deadlines, completed work, and reflections. A task planned for Friday and finished on Saturday stays in Friday’s plan and appears in Saturday’s completions.
- **Journey** — Review the week and write down what you want to try next.

Plans can change. Unfinished tasks stay on their original dates until you move them. You can finish one today, reschedule it, or send it back to the Inbox.

## Use on iPhone

Open [Do-it](https://do-it.sulthonkk-do-it.workers.dev) in Safari, tap **Share → Add to Home Screen**, and enable **Open as Web App**. Launch it from your Home Screen to use the standalone layout.

You need an internet connection to load and save your planner.

## Run locally

Do-it uses React, TypeScript, TanStack Start, and Cloudflare Workers with D1. Install [Bun](https://bun.sh/) and run these commands from the repository root.

```sh
bun install
bunx wrangler d1 migrations apply do-it --local
bun run dev
```

Open [localhost:3000](http://localhost:3000) and create a test account. Local development uses a separate D1 database.

## Checks

```sh
bun test
bunx tsc --noEmit
bun run build
```

## Deployment

This repository uses [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-an-existing-worker) to deploy pushes to `main`. The build runs `bun run build` and the deploy command is `bun run wrangler deploy --keep-vars`.

Workers Builds does not apply D1 migrations automatically. Maintainers should apply backward-compatible migrations before pushing code that depends on them.

```sh
bunx wrangler login
bunx wrangler d1 migrations apply do-it --remote
```

For your own deployment, create a D1 database and update the Worker name and database settings in `wrangler.jsonc` before running remote commands. Regenerate types with `bunx wrangler types` after changing bindings.

## Current limitations

- Email verification and password reset are unavailable.
- If another tab saves changes first, download your unsaved changes before reloading. Conflicting edits need to be reconciled manually.
