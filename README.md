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

## Database migrations

`drizzle/0000_store.sql` is the baseline through `0003_crew_categories.sql`.
Keep its filename so existing preview and production databases skip it.
Keep their migration history intact and start new migrations at `0004`.

If a local database applied the old `0000_store.sql` but stopped before
`0003_crew_categories.sql`, finish migrating it on the previous revision
before switching, or reset it if the data is disposable.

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
in a fresh subdirectory of `.cloudflare/e2e`, and starts a separate MailDev inbox.
The test runner removes its database on exit so rate limits reset between runs.

## Deployments

- Local development and deployments use the project-pinned Cloudflare CLI
  (`pnpm exec cf`). Use `pnpm exec cf auth login` for local account operations.
- In Cloudflare Workers Builds, enable **Disable builds** and uncheck **Builds
  for non-production branches**.
- In GitHub Actions, set the `CLOUDFLARE_API_TOKEN` secret and
  `CLOUDFLARE_ACCOUNT_ID` variable for both environments.

### Production

- In the GitHub **production** environment, set the `ADMIN_USERNAME`,
  `ADMIN_PASSWORD`, and `BETTER_AUTH_SECRET` secrets and the `BETTER_AUTH_URL`
  variable (`https://oneforthecity.com`). Each release sends all four to the Worker.
- Publish a GitHub release marked **Latest** from `main` using a stable SemVer tag.
- The production token needs Workers deploy and D1 migration access. The
  workflow applies pending migrations before deploying the Worker.
- Run `pnpm prod:secrets` to upload other production Worker secrets, such as
  `SMTP_URL`, from `.env.cf-secrets`.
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
