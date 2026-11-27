# EPR Verify

EPR Verify checks a certificate reference against its stored processor and PIBO
records, the processor's active Consent to Operate, live GST registration, and
the processor's trailing 12-month issued quantity. Results are rule-based and
show only the public fields defined for certificate checks.

## Local development

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Configure the Supabase project URL and anon key, a TLS-enabled Postgres
   connection string in `DATABASE_URL`, and a GSTIN API key.
4. Apply [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql)
   to the Supabase project.
5. Start the app with `npm run dev`, then open `http://localhost:3000/check`.

The database must contain certificate, processor, PIBO, and CTO records before
a certificate can pass verification. No sample records or success fallbacks
are included. Keep `.env.local` and all service credentials out of Git.

## Verification behavior

`POST /api/verify` accepts `{ "certId": "..." }`. It checks that the reference
resolves to exactly one certificate, that its processor is active and has an
active unexpired CTO, that the GSTIN API reports the processor as active, and
that certificates issued by that processor in the trailing 12 months do not
exceed registered capacity.

The public response includes only the PIBO name and recycled-content percentage
alongside the result. Provider, database, or configuration failures are
returned as service errors; they are not reported as a failed certificate.
Live GST lookups can consume credits from the configured GSTIN API account.

## Data access and deployment

The migration enables row-level security and creates `public_certificates`,
which exposes only the PIBO name, certificate status, and recycled-content
percentage to public and authenticated readers. Owner policies use `owner_id`
and regulator roles from trusted JWT `app_metadata`.

The verification route runs in the Node.js runtime and uses Drizzle with
`DATABASE_URL`. The Cloudflare deployment adapter and production database
connectivity settings still need to be configured before deployment.

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE).
