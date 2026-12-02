# Development

Use the pnpm and Node.js versions pinned in `package.json`.

```sh
pnpm install
pnpm node --version
pnpm dev
```

Run project commands through pnpm so they use the managed Node.js version.
GitHub Actions reads the same Node.js pin from `devEngines.runtime` in
`package.json`. To upgrade Node.js, run `pnpm runtime set node <version>`,
review the `engines.node` compatibility range, and commit `package.json` and
`pnpm-lock.yaml` together.

Cloudflare Workers runs the deployed app; this Node.js version is for local
development and build tools.

## Staff sign-in

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env` for local development.
Use Worker secrets for deployments. Production reads the values uploaded by
`pnpm prod:secrets` from `.env.cf-secrets`. Preview Workers inherit them from
Previews Base. The username uses 3 to 30 letters, digits, underscores, or dots.
Generate a password with `openssl rand -hex 24`.

Run `pnpm db:migrate:local` before opening `/admin` locally. The first sign-in
attempt provisions the single staff account and stores a Better Auth password
hash. After changing either setting, the next sign-in attempt updates the
account and revokes its existing sessions. Staff and crew managers use separate
sessions and can sign out independently.

Staff sign-in uses the environment's existing `BETTER_AUTH_URL` and
`BETTER_AUTH_SECRET`. Deployments apply the schema migration before starting the
Worker. Account provisioning runs in the Worker when staff first sign in.

## Reset local database

Delete `.cloudflare/state/v3/d1` then run `pnpm db:migrate:local`.
To retain local data from Wrangler, copy `.wrangler/state/v3/d1` to
`.cloudflare/state/v3/d1` before creating a new local database.

## Browser tests

```sh
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright starts the app with `cf dev`, migrates a dedicated local D1 database
under `.cloudflare/e2e`, and starts a separate MailDev inbox for the test.

## Deployments

- Local development and deployments use the project-pinned Cloudflare CLI
  (`pnpm exec cf`). Use `pnpm exec cf auth login` for local account operations.
- In Cloudflare Workers Builds, enable **Disable builds** and uncheck **Builds
  for non-production branches**.
- In GitHub Actions, set the `CLOUDFLARE_API_TOKEN` secret and
  `CLOUDFLARE_ACCOUNT_ID` variable for both environments.

### Production

- Publish a GitHub release marked **Latest** from `main` using a stable SemVer tag.
- The production token needs Workers deploy and D1 migration access. The
  workflow applies pending migrations before deploying the Worker.
- Run `pnpm prod:secrets` to upload production Worker secrets from
  `.env.cf-secrets`.
- Check **Actions > Deploy production**.

If a migration fails, the workflow stops before deploying the Worker. D1 rolls
back the failing migration and keeps earlier successful migrations applied.
Regular CI rehearses all migrations on an empty local D1 database. That check
does not exercise existing production data.

### Preview

- In Cloudflare, open the `oneforthecity` Worker and enable **Preview** under
  **Domains > Worker URL**. The preview token needs Workers deploy and D1
  migration access.
- Create the `oneforthecity-preview` D1 database if needed. All manual preview
  deployments use this shared database.
- Set `BETTER_AUTH_SECRET` and `SMTP_URL` in the GitHub **preview** environment.
  Each deploy updates both Worker secrets on the selected Preview and sets
  `BETTER_AUTH_URL` to its URL.
- Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the Worker's **Previews Base**
  secrets for admin testing.
- Previews are created or updated only when you run **Actions > Deploy preview
  > Run workflow** and select a branch.
- Find **Open preview** in the run summary. The URL serves the latest preview.
- For Stripe testing, set `PREVIEW_STRIPE_PUBLISHABLE_KEY` in GitHub and
  `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in Previews Base. Use Stripe
  test credentials and the Preview's `/store/webhook/stripe` endpoint.

## Compressing images

```
magick <in.jpg> -resize 50% -quality 92 <out.jpg>
```
