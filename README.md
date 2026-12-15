# Do-it

A learning progress tracker built with TanStack Start, Bun, Cloudflare Workers, and D1. The interface is in English.

## Local setup

```bash
bun install
bunx wrangler d1 migrations apply do-it --local
bun run dev
```

Open `http://localhost:3000`. Register with an email address and a password of at least 12 characters. Local development uses a local D1 database.

## Deploy

The D1 database ID in `wrangler.jsonc` is a placeholder. Create a remote D1 database named `do-it`, replace that ID, apply the migration remotely, then deploy:

```bash
bunx wrangler login
bunx wrangler d1 create do-it
bunx wrangler d1 migrations apply do-it --remote
bun run deploy
```

Run `bunx wrangler types` after changing the Wrangler configuration.

## Current limitations

- Email verification and password reset are not implemented.
- Satoshi loads from an external font CDN.
- The account document uses optimistic versioning; concurrent edits on two devices require reload on conflict.


