import { z } from "zod";
import { verifyCertificate } from "@/lib/verify";

const requestSchema = z.object({
  certId: z.string().trim().min(1).max(128),
});

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json(
      { error: "certId must be a non-empty string of at most 128 characters." },
      { status: 400 },
    );
  }

  try {
    const result = await verifyCertificate(parsed.data.certId);
    return Response.json({
      status: result.status,
      ...(result.reason ? { reason: result.reason } : {}),
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    console.error("Certificate verification failed", error);
    return Response.json(
      { error: "Certificate verification failed." },
      { status: 400 },
    );
  }
}
