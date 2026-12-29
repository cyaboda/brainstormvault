import { serve } from "../../../../lib/media";
import { configured } from "../../../../lib/supabase";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!configured) return new Response(null, { status: 404 });
  return serve((await ctx.params).id, true);
}
