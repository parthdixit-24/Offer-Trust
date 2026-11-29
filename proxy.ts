import { NextResponse, type NextRequest } from "next/server";
import { isTrustedMutationOrigin } from "./lib/request-origin";

export function proxy(request: NextRequest) {
  if (!isTrustedMutationOrigin(request.method, request.headers)) {
    return NextResponse.json(
      { error: "Cross-origin request blocked." },
      { status: 403 }
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
