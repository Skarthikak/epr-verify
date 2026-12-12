import { signInRequestSchema } from "@/schemas/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logServerError, readJsonBody } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    if (!body.ok) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }

    const parsed = signInRequestSchema.safeParse(body.value);
    if (!parsed.success) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }

    const rateLimit = await rateLimitRequest(request, "auth", 30);
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "Too many requests." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      return Response.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    return Response.json({ authenticated: true });
  } catch (error) {
    logServerError("Authentication sign-in failed", error);
    return Response.json(
      { error: "Something went wrong." },
      { status: 500 },
    );
  }
}
