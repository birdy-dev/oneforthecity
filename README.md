# Development

Use the pnpm and Node.js versions pinned in `package.json`.
On a fresh checkout, copy `.env.example` to `.env` and follow its instructions
to generate the local authentication secret and staff password.

```sh
pnpm install
pnpm node --version
pnpm db:migrate:local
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
Keep their migration history intact. The first incremental migration is
`0004_crew_photos.sql`.

If a local database applied the old `0000_store.sql` but stopped before
`0003_crew_categories.sql`, finish migrating it on the previous revision
before switching, or reset it if the data is disposable.

## Reset local database

Delete `.cloudflare/state/v3/d1` then run `pnpm db:migrate:local`.
For a full disposable reset, also delete `.cloudflare/state/v3/r2` to remove
the photos associated with the discarded database.
To retain local data from Wrangler, copy `.wrangler/state/v3/d1` to
`.cloudflare/state/v3/d1` before creating a new local database.

## Local crew photos

`pnpm dev` provides the Worker with a local `CREW_PHOTOS` R2 binding.
Cloudflare simulates the bucket on disk under `.cloudflare/state`. It persists
across restarts and needs no Docker container, Cloudflare login or remote bucket.
The local `IMAGES` binding handles WebP encoding and resizing. Run
`pnpm db:migrate:local` before using photos in an existing checkout.

List local objects with the development config and keep `--local` on R2 commands.

```sh
pnpm exec cf r2 objects list --bucket-name oneforthecity-photos-dev --local --mode development
```

## Browser tests

```sh
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright starts the app with `cf dev`, migrates a dedicated local D1 database
in a fresh subdirectory of `.cloudflare/e2e`, and starts a separate MailDev inbox.
The local R2 bucket uses the same isolated test directory. The test runner
removes the directory on exit so photos and rate limits reset between runs.

## Deployments

- Local development and deployments use the project-pinned Cloudflare CLI
  (`pnpm exec cf`). Use `pnpm exec cf auth login` for local account operations.
- In Cloudflare Workers Builds, enable **Disable builds** and uncheck **Builds
  for non-production branches**.
- In GitHub Actions, set the `CLOUDFLARE_API_TOKEN` secret and
  `CLOUDFLARE_ACCOUNT_ID` variable for both environments.

### Crew photo storage

Before deploying, create the private Standard R2 bucket for the target
environment and enable Cloudflare Images transformations. Preview uses
`oneforthecity-photos-preview` and production uses `oneforthecity-photos`.
Leave public bucket access disabled. The Worker checks registration and
permissions on each read. Only a registered crew's group photo is public.

Each crew has one `{crewId}/crew.webp` key and each member has one
`{crewId}/members/{memberId}.webp` key. Replacement overwrites the key.
The original stays on the device. The picker accepts up to 20 MB and 50
megapixels. The Worker accepts cropped JPEGs up to 8 MB. Each manager has
10 attempts per minute and 100 per 24 hours across all crews and members,
including failed image validation. The Worker stores a 2160 x 2160 WebP
of at most 2 MB and generates smaller display images on request.
Monitor the account's transformation allowance, including uploads and
replacements. Deleting a lineup entry or crew queues R2 cleanup in D1.
If cleanup fails, pending rows are retried on the next deletion.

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
