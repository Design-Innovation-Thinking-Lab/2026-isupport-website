import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

// Optimistic check only: redirects unauthenticated visitors away from /admin
// before the page renders, based on the JWT cookie (no database call). The
// real authorization check stays in each admin route/layout — this only
// improves the experience, it is not the security boundary.
export default auth((req) => {
  if (!req.auth) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
});

export const config = {
  matcher: ["/admin/:path*"],
};
