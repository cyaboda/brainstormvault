import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
const url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_PUBLISHABLE_KEY;
export const configured = !!(url && key);
export function anonymous() {
  return createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (url, opts) => fetch(url, { ...opts, cache: "no-store" }),
    },
  });
}
export async function session() {
  const jar = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items)
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
            });
        } catch {
          /* Refreshed by proxy on server component requests. */
        }
      },
    },
  });
}
export async function authorized() {
  if (!configured) return null;
  const db = await session();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  const check = await db.rpc("cms_admin");
  return check.data === true && !check.error ? db : null;
}
