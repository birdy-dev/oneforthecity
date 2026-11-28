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

## Email preview

Run `pnpm email:preview` and open [localhost:3000](http://localhost:3000) to preview
the crew confirmation email with sample registration details.

## Email delivery

Call `sendEmail` from server code with `to` and `email: { template, args }`.
The template uses `args` to generate the subject and body.

Run `pnpm email:dev` to start the app and MailDev together. MailDev prints its
SMTP address and inbox URL at startup. The defaults are SMTP at `127.0.0.1:1026`
and the [local inbox](http://127.0.0.1:1081). Copy the settings from
[`.env.example`](.env.example) into `.env`. The `SMTP_URL` port configures
both the app and MailDev's SMTP listener.

For Resend, set the Worker secret `SMTP_URL` to
`smtps://resend:REPLACE_WITH_API_KEY@smtp.resend.com:465`. Percent-encode
reserved URL characters in credentials. The app uses
`registration@oneforthecity.com` as its sender, so verify `oneforthecity.com`
in Resend before sending. [Resend SMTP settings](https://resend.com/changelog/smtp-service)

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
