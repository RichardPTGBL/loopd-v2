import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const destination = new URL(
    `${request.nextUrl.pathname.replace(/^\/api/, "")}${request.nextUrl.search}`,
    `${apiOrigin()}/`,
  );
  return NextResponse.rewrite(destination);
}

export const config = {
  matcher: "/api/:path*",
};

function apiOrigin(): string {
  const env = process.env;
  const configured = env.PUBLIC_API_URL?.trim() || env.API_PROXY_URL?.trim();
  return (configured || "http://127.0.0.1:3001").replace(/\/$/, "");
}
