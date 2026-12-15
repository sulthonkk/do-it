# Do-it

A learning progress tracker built with TanStack Start, Bun, Cloudflare Workers, and D1. The interface is in English.

The milestone checklist uses the free [AffectUI Progress Tracker](https://www.affectui.com/components/progress-tracker), retrieved through AffectUI's MCP endpoint and adapted to Do-it's coral design tokens and persisted goal state.

Live app: https://do-it.sulthonkk-do-it.workers.dev

## Local setup

```bash
bun install
bunx wrangler d1 migrations apply do-it --local
bun run dev
```

Open `http://localhost:3000`. Register with an email address and a password of at least 12 characters. Local development uses a local D1 database.

## Deploy

The remote D1 database is configured in `wrangler.jsonc`. Apply the migration remotely, then deploy:

```bash
bunx wrangler login
bunx wrangler d1 migrations apply do-it --remote
bun run deploy
```

Run `bunx wrangler types` after changing the Wrangler configuration.

The main goal, task, reflection, weekly review, and shared video-resume flows were exercised with `agent-browser`. The production milestone checklist was also verified to keep its `Practiced` status after reload.

## Current limitations

- Email verification and password reset are not implemented.
- Registration and login are throttled in D1. Passwords use salted PBKDF2 at Cloudflare's supported 100,000-iteration limit.
- Satoshi loads from an external font CDN.
- The account document uses optimistic versioning; concurrent edits on two devices require reload on conflict.
