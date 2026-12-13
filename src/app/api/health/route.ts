export const runtime = "nodejs";

export function GET() {
  return Response.json(
    {
      status: "ok",
      service: "epr-verify",
      database: process.env.DATABASE_URL ? "configured" : "demo",
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
