import Scene from "../Scene";
import "../style.css";
import { CatalogProvider } from "../PublicData";
import { currentCatalog } from "../../lib/public";
import { configured } from "../../lib/supabase";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initial = await currentCatalog();
  return (
    <html lang={initial.meta?.language || "en"}>
      <body>
        <CatalogProvider initial={initial} active={configured}>
          <Scene />
        </CatalogProvider>
        {children}
      </body>
    </html>
  );
}
