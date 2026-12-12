import { NextResponse, type NextRequest } from "next/server";

function configuredOrigin() {
  const origin = process.env.APP_ORIGIN;
  if (!origin) {
    throw new Error("APP_ORIGIN must be configured.");
  }
  return new URL(origin).origin;
}

export function middleware(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowedOrigin = configuredOrigin();

  if (origin && origin !== allowedOrigin) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (request.method === "OPTIONS") {
    if (!origin) {
      return new NextResponse(null, { status: 204 });
    }

    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Origin": allowedOrigin,
        Vary: "Origin",
      },
    });
  }

  const response = NextResponse.next();
  if (origin === allowedOrigin) {
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
