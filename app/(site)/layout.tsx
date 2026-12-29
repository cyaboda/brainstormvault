import Scene from "../Scene";
import "../style.css";
import { CatalogProvider } from "../PublicData";
import { currentCatalog } from "../../lib/public";
import { configured } from "../../lib/supabase";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const c = await currentCatalog();
  const title = c.meta?.title || "Brainstorm | Independent Electronic Artist";
  const description = c.meta?.description || "Official website of Brainstorm, independent electronic artist.";
  return {
    metadataBase: new URL("https://itsmebrainstorm.com"),
    title,
    description,
    keywords: c.meta?.keywords?.split(",").map((s) => s.trim()).filter(Boolean),
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: "Brainstorm", title: c.meta?.og || title, description: c.meta?.summary || description, url: "https://itsmebrainstorm.com", images: c.meta?.image ? [{ url: c.meta.image }] : [] },
    twitter: { card: "summary_large_image", title: c.meta?.og || title, description: c.meta?.summary || description, images: c.meta?.image ? [c.meta.image] : [] },
  };
}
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
