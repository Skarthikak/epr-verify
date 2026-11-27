import { z } from "zod";
import { DatabaseConfigurationError } from "@/lib/db";
import { GstnVerificationError } from "@/lib/gstn";
import { verifyCertificate } from "@/lib/verify";

const requestSchema = z.object({
  certId: z.string().trim().min(1).max(128),
});

export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > 4096) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json(
      { error: "Enter a certificate reference of 1 to 128 characters." },
      { status: 400 },
    );
  }

  try {
    const result = await verifyCertificate(parsed.data.certId);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof DatabaseConfigurationError) {
      return Response.json(
        { error: "Verification is not configured yet." },
        { status: 503 },
      );
    }

    if (error instanceof GstnVerificationError) {
      const status = error.kind === "configuration" ? 503 : 502;
      return Response.json({ error: error.message }, { status });
    }

    console.error("Certificate verification failed", error);
    return Response.json(
      { error: "Verification is temporarily unavailable." },
      { status: 503 },
    );
  }
}
