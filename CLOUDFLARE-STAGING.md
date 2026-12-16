# LAPIS — Cloudflare staging

This branch prepares an isolated Cloudflare Workers deployment. It does not replace the production Vercel deployment.

## Current deployment target

- Worker name: `lapis-staging`
- Static assets: repository root, filtered by `.assetsignore`
- API: `worker.js`, dispatching the existing `api/*.js` handlers
- Database: existing Supabase project (no schema changes)
- Photos: existing Cloudflare R2 bucket (no object migration)
- Scheduled triggers: none. The separate `net2phone-scheduler` Worker and its five Cron Triggers remain untouched.

## Required Worker secrets / variables

Configure these in Cloudflare > Workers & Pages > lapis-staging > Settings > Variables and Secrets:

Required:
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (secret)
- `SUPABASE_PUBLISHABLE_KEY`
- `LAPIS_BOOTSTRAP_SECRET` (secret; only needed for the controlled initial-admin bootstrap endpoint)

For the existing OCR integration:
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_AI_API_TOKEN` (secret)

Set `NODE_ENV=production`.

## Existing photo bucket

Preferred: add an R2 bucket binding named `LAPIS_PHOTOS` pointing to the existing private photo bucket. Do not create a new bucket and do not enable public access.

The code keeps the existing S3-compatible R2 credential path as a fallback. If no native binding is configured, set these as secrets/variables using the existing values from the current deployment:
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID` (secret)
- `R2_SECRET_ACCESS_KEY` (secret)
- `R2_BUCKET_NAME`
- `R2_ENDPOINT` (optional; defaults to the account endpoint)

Never commit real values to Git.

## Local development

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Copy `.dev.vars.example` to `.dev.vars` and fill it with development credentials.
4. Run `npm run dev`.

## First deployment checks

1. Open `/api/health`; it should return `ok: true`.
2. Open `/api/auth-config`; it should return the public Supabase URL and publishable key only.
3. Test login/session/logout using a test user.
4. Verify a read-only query to the existing vault list.
5. Verify private photo read using an existing authorized session.
6. Only then test create/update and photo upload using a designated test record.

Do not point the production domain to this Worker until all checks pass. Keep Vercel and the existing production branch unchanged during the parallel test.
