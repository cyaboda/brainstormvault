import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const db = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (items, headers) => {
          for (const { name, value } of items) req.cookies.set(name, value);
          res = NextResponse.next({ request: req });
          for (const { name, value, options } of items)
            res.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
            });
          for (const [k, v] of Object.entries(headers || {}))
            res.headers.set(k, String(v));
        },
      },
    });
    await db.auth.getClaims();
  }
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set(
    "Content-Security-Policy",
    "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  );
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
export const config = { matcher: "/asterone/:path*" };
