import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (request.headers.has("x-middleware-subrequest")) {
    return NextResponse.json(
      { error: "Forbidden." },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/:path*",
};
