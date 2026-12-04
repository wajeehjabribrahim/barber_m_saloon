import { auth } from "@/auth";
import { allow } from "@/lib/rate-limit";

// Admin: optimistic redirect only; every page and server action re-checks the session (requireOwner).
// Public tickets: rate limit lookups per client address.
export default auth((req) => {
  if (req.nextUrl.pathname.startsWith("/q/")) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
    if (!allow(ip)) {
      return new Response("طلبات كثيرة، حاول بعد دقيقة", { status: 429, headers: { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" } });
    }
    return;
  }
  if (!req.auth) {
    return Response.redirect(new URL("/login", req.nextUrl));
  }
});

export const config = { matcher: ["/admin/:path*", "/q/:path*"] };
