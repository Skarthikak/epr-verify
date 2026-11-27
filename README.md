# EPR Verify

Compliance verification engine for India's EPR plastic waste system.

## Tech stack

Next.js 16, Supabase, Drizzle, Zod, and Cloudflare Pages.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For authenticated and
database-backed features, copy `.env.example` to `.env.local` and configure
your Supabase, database, and GSP settings.

## Architecture

```text
+-------------------+       +-------------------+       +-------------------+
|     Ingestion     | ----> |       Ledger      | ----> |     Consumer      |
| Certificate data  |       | Verification and  |       | /check, QR, and   |
| and GSP checks    |       | append-only audit |       | PIBO dashboard    |
+-------------------+       +-------------------+       +-------------------+
```

## License

Public application code: MIT. Verification engine: proprietary.
