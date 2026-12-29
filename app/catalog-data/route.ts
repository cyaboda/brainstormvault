import { currentCatalog } from "../../lib/public";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(await currentCatalog(), {
    headers: { "Cache-Control": "no-store" },
  });
}
