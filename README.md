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

## Email

- `pnpm dev` starts the app and the [MailDev inbox](http://127.0.0.1:1081) together.
- `pnpm dev:web` starts the app by itself.
- `pnpm email:preview` starts the [template preview](http://localhost:3000).
- SMTP settings are in [`.env.example`](.env.example).

## Crew accounts

Set `BETTER_AUTH_URL` to the app origin and generate a `BETTER_AUTH_SECRET` with
`openssl rand -hex 32`. Set these in `.env` locally and as Worker bindings in
each deployed environment. Use a different secret for each environment.

Run `pnpm db:migrate:local`, then `pnpm dev` and open
`http://localhost:5173/onboard`. The first step collects the crew name and the
manager's name and email. Verifying the one-time code creates the account and
crew, then opens the crew details at `/crews/<crew-slug>`. Managers can edit
details in the Edit dialog. Saving reloads the details at the current slug.
`/crews` opens the details directly for managers with one crew. The **Your crews**
link opens the list, where managers can create another crew. Managers can log
in again at `/onboard`. The preview workflow applies the D1 migration
automatically. For production, apply it with
`pnpm db:migrate:remote` before releasing the crew registration feature.

Crew accounts have the `crew_manager` role and can access their own crews.

## Deployments

- In Cloudflare Workers Builds, enable **Disable builds** and uncheck **Builds
  for non-production branches**.
- In GitHub Actions, set the `CLOUDFLARE_API_TOKEN` secret and
  `CLOUDFLARE_ACCOUNT_ID` variable for both environments.

### Production

- Publish a GitHub release marked **Latest** from `main` using a stable SemVer tag.
- Check **Actions > Deploy production**.

### Preview

- Create the `oneforthecity-preview` D1 database and enable `workers.dev` in
  Cloudflare. The preview token needs Workers deploy and D1 migration access.
- Open **Actions > Deploy preview > Run workflow** and select a branch.
- Find **Open preview** in the run summary. The URL serves the latest preview.
- For Stripe testing, set `PREVIEW_STRIPE_PUBLISHABLE_KEY` in GitHub and
  `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` on the preview Worker. Use Stripe
  test credentials and the `/store/webhook/stripe` endpoint.

## Compressing images

```
magick <in.jpg> -resize 50% -quality 92 <out.jpg>
```
