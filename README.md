# Do-it

Do-it is a web app for self-directed learning. Break learning goals into milestones, schedule study sessions, and write down what you learned. For example, you can split a three-hour Rust tutorial across a week and resume the video where you left off in your next session.

Track each goal through milestones and checklist steps, keep study sessions separate from goal deadlines, and review your progress each week. Video watch progress, completed steps, and learning outputs are tracked separately so finishing a video does not automatically complete a goal.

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
