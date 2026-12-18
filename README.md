# EPR Verify

EPR Verify is a Next.js application for looking up certificate and processor
records and presenting the evidence available to the service. It is not a
government registry and does not independently prove that physical recycling
occurred.

## Architecture

```mermaid
flowchart LR
  Browser["Browser / QR scanner"] --> Check["/check"]
  Browser --> QR["/qr/[id]"]
  Check --> VerifyAPI["POST /api/verify"]
  QR --> VerifyAPI
  VerifyAPI --> Normalize["Zod ID validation + normalization"]
  Normalize --> Limit["Rate limit"]
  Limit --> Engine["Verification engine"]
  Engine --> DB["PostgreSQL / Supabase"]
  Engine --> Project["Public response allowlist"]
  Project --> Browser
  SampleAPI["GET /api/verify/samples"] --> PublicView["public_real_pwp_samples view"]
  PublicView --> DB
  Auth["Supabase Auth and app features"] -. separate .-> Browser
```

## Verification routes

| Route | Purpose |
|---|---|
| `/qr/[id]` | QR-friendly page that calls the same verifier as the lookup form. |
| `/check` | Single-certificate and batch lookup. IDs are URL-decoded, Unicode-normalized, trimmed, uppercased, validated, and deduplicated before lookup. |
| `POST /api/verify` | Accepts `{ "certId": "..." }`; optional `refresh: true` requests refresh where supported. |
| `GET /api/verify/samples` | Returns a small, allowlisted set of source-backed processor samples. |
| `GET /api/health` | Database health summary. |

Verification outcomes are deliberately distinct:

| Status | Meaning | HTTP status |
|---|---|---:|
| `VERIFIED` | The certificate record is active and configured checks passed. | 200 |
| `EXPIRED` | The certificate is expired. | 200 |
| `REVOKED` | The certificate is recorded as revoked. | 200 |
| `FLAGGED` | A check found a mismatch or concern that needs review. | 200 |
| `SOURCE_VERIFIED` | A public processor registry row was found; this is **not** certificate verification. | 200 |
| `NOT_FOUND` | The ID is valid, but no matching certificate exists in the configured data. | 404 |
| `UNAVAILABLE` | Verification could not be completed. The response includes a stable `reasonCode`; no raw database or provider errors are returned. | 503 |

Batch results retain these statuses per ID. An absent certificate is not counted
as an unavailable service result, and results without checks do not display a
misleading “0 detailed results” list.

## Security and data handling

- The API validates request IDs with Zod before querying. Database rows used for
  verification and sample responses are also validated before use.
- API responses pass through a public-field allowlist. GSTINs are masked;
  operator fact-check notes, evidence payloads, and internal metadata are not
  included in public verification responses.
- Migration `009_public_pwp_sample_view.sql` revokes direct `anon` and
  `authenticated` access to the source tables. It exposes only sample ID, unit
  name, state, source name, and fetch time through
  `public.public_real_pwp_samples`.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never prefix it with
  `NEXT_PUBLIC_` or put it in browser code. Public browser Supabase access uses
  only the anon key and must remain protected by RLS.
- `DATABASE_URL` is server-side. Cloudflare Workers can use a server-side
  Hyperdrive binding named `HYPERDRIVE` instead.

Apply the SQL migration to each Supabase environment before deploying code that
uses the restricted sample view. Existing applied migrations are left intact;
the security change is forward-only.

## Local setup

Requirements: Node.js 22+ and npm.

1. Install dependencies and create a local environment file:

   ```bash
   npm ci
   cp .env.example .env.local
   ```

2. Start the optional local PostgreSQL container:

   ```bash
   docker compose up -d postgres
   ```

3. Use a PostgreSQL connection in `DATABASE_URL`. The included local container
   uses:

   ```text
   postgresql://epr_verify:epr_verify_local@localhost:5432/epr_verify
   ```

   Set `DATABASE_SSL=false` for that local database. Use your own credentials
   and a managed TLS connection in deployed environments.

4. Configure `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Supabase-backed application features.
   Keep `SUPABASE_SERVICE_ROLE_KEY` server-side and only set it if a server
   feature requires it.

5. Apply the Drizzle schema and any environment-specific SQL migrations, then
   start the app:

   ```bash
   npm run db:push
   npm run dev
   ```

   `npm run db:push` syncs the Drizzle schema; it does not apply the custom
   Supabase RLS/view migrations. Apply those through the Supabase migration
   workflow after reviewing the target project's migration history.

   In local development, `DATA_MODE=mock` enables bundled sample records when
   no database is configured. Do not use mock mode in production.

Useful checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deployment

### Vercel

The current production deployment path is Vercel: `.github/workflows/ci.yml`
deploys the `main` branch to the Vercel project `epr-verify`. Configure
environment variables in that Vercel project's Production and Preview
environments as appropriate:

- `DATABASE_URL` (required for live database verification and persistent rate
  limiting)
- `DATABASE_SSL` (set to `true` when the selected PostgreSQL provider requires
  TLS)
- `APP_ORIGIN` (the exact public origin, such as `https://example.com`)
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase
  browser/server clients)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, only if required by a server
  feature)
- Optional provider configuration: `GSP_API_KEY`, `GSP_BASE_URL`,
  `GSTIN_API_KEY`, `GSTN_IRN_API_URL`, `GSTN_IRN_API_TOKEN`,
  `KNOWN_CTO_ISSUERS`, and `SCRAPER_ENABLED`.

The checked-in workflow establishes Vercel as the active deployment target; it
does not confirm that project secrets are populated. Verify the variable names
and values in Vercel's environment settings without exposing secret values.

### Cloudflare

`wrangler.toml` and `open-next.config.ts` configure OpenNext for **Cloudflare
Workers**. This is not a dynamic Next.js Pages deployment. Cloudflare Pages
supports static Next.js output; use Workers for this app's server-rendered
routes and API handlers.

For Workers, enable the `nodejs_compat` compatibility flag and create a
Hyperdrive binding named `HYPERDRIVE` that points to PostgreSQL. The server
reads the binding's `connectionString`; it never needs to be copied into
browser-visible settings. Configure Supabase and provider secrets as Worker
secrets/variables. Local Cloudflare development can be initialized through
`next.config.ts`; without a local or remote Hyperdrive binding, configure
`DATABASE_URL` for the local process instead.

Build and deploy with the Cloudflare adapter after configuring the Worker and
its bindings:

```bash
npm run cf:build
npx wrangler deploy
```

Do not treat the Cloudflare Workers config as evidence that the current
production site runs on Cloudflare; CI currently deploys to Vercel.

## Environment variables

`.env.example` lists supported local variables. `NEXT_PUBLIC_*` values are
browser-visible by design; all database URLs, service-role keys, and provider
tokens must remain server-side. Set `APP_ORIGIN` to the exact host serving the
app to avoid rejecting legitimate verification requests.

## EPR compliance disclaimer

EPR Verify is an independent software tool. It is not operated, endorsed, or
certified by the Central Pollution Control Board (CPCB), any State Pollution
Control Board (SPCB), or another government authority. Public-source entries,
processor registrations, and automated checks may be incomplete, stale, or
incorrect. A `VERIFIED` result means only that the configured data and checks
passed; it is not legal advice, an official compliance determination, or proof
that recycling physically took place. Confirm compliance obligations and
primary-source records with the relevant CPCB/SPCB and qualified counsel.

## License

MIT
