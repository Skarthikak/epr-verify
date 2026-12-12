# EPR Verify

An automated plastic EPR certificate verification platform for consumers, PIBOs, PWPs, and regulators in India's Rule 11A context.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Next.js](https://img.shields.io/badge/Next.js-15.5.29-black?logo=nextdotjs)](https://nextjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org/) [![Vercel](https://img.shields.io/badge/Vercel-Live-black?logo=vercel)](https://instant-indigo-m6fni1y.tmp.now) [![Tests](https://img.shields.io/badge/Tests-Vitest-green?logo=vitest)](#tests)

## Problem → Solution

Plastic EPR certificates are difficult for consumers and regulators to verify independently.  
EPR Verify runs a six-check automated verification engine and returns an evidence-backed `VERIFIED` or `FLAGGED` verdict with an audit entry.

## Architecture

```mermaid
graph LR
  A[Consumer QR] --> B[/check]
  B --> C[Verify Engine]
  C --> D[6 Checks]
  D --> E[CPCB Registry]
  D --> F[SPCB State]
  D --> G[GSTN]
  D --> H[PWP Capacity]
  D --> I[Duplication]
  C --> J[Verdict: VERIFIED / FLAGGED]
  J --> K[Audit Log]
```

## Verification Pipeline

1. Resolve the certificate by external ID.
2. Confirm the PWP exists and is active.
3. Confirm an active, current SPCB CTO.
4. Confirm the PWP GSTIN status.
5. Check certificate issuance against the trailing 12-month PWP capacity.
6. Detect duplicate external certificate IDs.

Each result is appended to the audit log. Demo records use `DATA_MODE=mock`; database-backed verification uses Drizzle/Postgres when `DATABASE_URL` is configured.

## Routes

| Route | Purpose |
|---|---|
| [`/`](src/app/page.tsx) | Product entry point and role selection |
| [`/check`](src/app/check/page.tsx) | Single and batch certificate verification |
| [`/dashboard`](src/app/dashboard/page.tsx) | PIBO EPR targets, credit gaps, compensation exposure, and Rule 11A QR |
| [`/recycler-passport`](src/app/recycler-passport/page.tsx) | PWP capacity, CTO validity, GSTIN status, and issuance ledger |
| [`/login`](src/app/login/page.tsx) | Supabase sign-in |
| [`/qr/[id]`](src/app/qr/[id]/page.tsx) | Public Rule 11A certificate resolution |
| [`/api/verify`](src/app/api/verify/route.ts) | Certificate verification API |
| [`/api/auth/sign-in`](src/app/api/auth/sign-in/route.ts) | Sign-in API |
| [`/api/auth/sign-out`](src/app/api/auth/sign-out/route.ts) | Sign-out API |

## Tech Stack

| Area | Technology |
|---|---|
| Application | Next.js 15.5.29 App Router, React 19 |
| Language | Strict TypeScript 5 |
| Styling | Tailwind CSS 4 |
| UI primitives | Local Card, Table, and Badge components |
| Database | Supabase Postgres |
| ORM / migrations | Drizzle ORM 0.45.4 and Drizzle Kit |
| Validation | Zod 4 |
| Auth | Supabase SSR |
| Tests | Vitest 3 |
| Deployment | Vercel; OpenNext for Cloudflare |

## Project Structure

```text
src/app/                  Routes and API handlers
src/components/ui/        Shared UI primitives
src/lib/adapters/         Mock and real verification adapters
src/lib/security/         Audit logging and rate limiting
src/lib/supabase/         Browser, server, and admin clients
src/lib/verify/           Verification engine and six checks
src/schemas/              Zod request schemas
src/types/                Shared verification types
src/lib/schema.ts         Drizzle database schema
supabase/migrations/      Supabase/Postgres migrations
supabase/tests/           Database security tests
scripts/                  Local database security setup
docs/                     Methodology and product specifications
```

## Local Development

Requirements: Node.js 20+, Docker, and npm.

```bash
npm install
cp .env.example .env.local
npx supabase start
npx drizzle-kit push
npm run dev
```

To use the standalone Docker Postgres instead:

```bash
docker compose up -d postgres
npm run db:push
npm run db:secure-local
npm run dev
```

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres/Drizzle connection |
| `DATABASE_SSL` | Enable SSL for Postgres |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service key |
| `DATA_MODE` | `mock` or database-backed behavior |
| `APP_ORIGIN` | Allowed application origin |
| `GSP_API_KEY` | Optional GSTN GSP API credential |
| `GSP_BASE_URL` | GSTN GSP API base URL |

Never expose `SUPABASE_SERVICE_ROLE_KEY` through a `NEXT_PUBLIC_` variable.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run test` | Run Vitest tests |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checking |
| `npm run db:push` | Push the Drizzle schema |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run cf:build` | Build with OpenNext for Cloudflare |

## Tests

```bash
npm run test
```

The suite covers certificate verdict paths, demo sample lookup, API schemas, and database rate limiting.

## Deployment

Vercel: [live temporary deployment](https://instant-indigo-m6fni1y.tmp.now)

```bash
npx vercel login
npx vercel --prod
```

Cloudflare/OpenNext:

```bash
npm run cf:build
npx wrangler deploy
```

Configure the environment variables listed above in the target platform.

## Security

- Supabase RLS and authenticated role scoping
- Append-only audit table
- SHA-256 audit-chain support
- Per-IP rate limiting
- Zod request validation
- Generic client-facing API errors

## Documentation

- [Verification methodology](docs/METHODOLOGY.md)
- [Build specification](docs/SPEC.md)
- [Strategy](docs/STRATEGY.md)

## License

[MIT License](LICENSE).
