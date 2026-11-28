# EPR Verify — Build Spec v1.0

## Stack
- Next.js 16 (App Router, TypeScript, Tailwind 4, shadcn/ui)
- Supabase (Postgres + Auth + RLS)
- Drizzle ORM
- Zod validation
- Cloudflare Pages (@cloudflare/next-on-pages) for commercial hosting
- GSTN lookup via a licensed GSP wrapper API (e.g., gstinapi.com)

## Pages
- /check → POST certId → returns verification result
- /dashboard → PIBO login → compliance status
- /qr/[id] → public consumer page
- /api/verify → API route (the engine)

## Verification Logic (lib/verify.ts)
1. certId exists in DB?
2. PWP is ACTIVE?
3. CTO not expired?
4. GSTIN active (API call)?
5. Issued qty ≤ registered capacity (12mo window)?
6. No duplicate externalId?
→ Return { status: 'VERIFIED'|'FLAGGED', reason?, data? }

## Schema (packages/database)
- certificates: id, externalId, pwpId, piboId, quantity, issueDate, expiryDate, status
- pwps: id, name, gstin, registeredCapacity, status, ctoExpiry
- ctos: id, pwpId, number, issueDate, expiryDate, status
- pibos: id, name, gstin, annualTarget, creditsHeld, status
- auditLog: id, entityId, entityTable, action, user, timestamp (append-only)

## RLS Rules
- Public: read certificates (limited fields: piboName, status, recycledContent%)
- PIBO: read own data only
- PWP: read own data only
- Admin (CPCB/SPCB): read all

## Files to Create (in order)
1. src/app/layout.tsx
2. src/app/page.tsx (landing)
3. src/app/check/page.tsx (form + result)
4. src/app/api/verify/route.ts
5. src/lib/verify.ts (the engine)
6. src/lib/schema.ts (Drizzle)
7. src/lib/supabase.ts (client)
8. src/lib/gstn.ts (GSP wrapper)
9. supabase/migrations/001_init.sql
10. README.md

## Constraints
- No ML. Rules only.
- No paid services except the licensed GSTN GSP wrapper API call.
- All code MIT. verify.ts logic is proprietary.
- Commercial hosting: Cloudflare Pages using @cloudflare/next-on-pages.

## Risks
- Political capture risk (Medium-High): Connected PWPs/PIBOs may pressure SPCBs; mitigated via central CPCB MoU, open-source transparency, and 2026 PWM independent auditor legal mandate.
