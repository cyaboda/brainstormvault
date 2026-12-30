import { notFound } from "next/navigation";
import { resolveRoute } from "../../catalog";
import { currentCatalog } from "../../../lib/public";
type Props = { params: Promise<{ path?: string[] }> };
export async function generateMetadata({ params }: Props) {
  const { path = [] } = await params;
  const data = await currentCatalog();
  const route = resolveRoute("/" + path.join("/"), data);
  const m = data.meta;
  const pageTitle = route?.release?.title ?? route?.section;
  const title = pageTitle ? pageTitle + " | Brainstorm" : "Brainstorm";
  const openGraphTitle = (m?.title || "Brainstorm") + " | " +
    (pageTitle ?? "Independent Electronic Artist");
  const canonicalPath = route?.release
    ? `/music/${route.release.slug}`
    : route?.section
      ? `/${route.section.toLowerCase()}`
      : "/";
  return {
    title,
    alternates: { canonical: canonicalPath },
    description: m?.description,
    keywords: m?.keywords,
    openGraph: m
      ? {
          title: m.og || openGraphTitle,
          description: m.summary || m.description,
          images: m.image ? ["https://itsmebrainstorm.com" + m.image] : [],
        }
      : undefined,
  };
}
export default async function Page({ params }: Props) {
  const { path = [] } = await params;
  if (
    path.length &&
    !resolveRoute("/" + path.join("/"), await currentCatalog())
  )
    notFound();
  return null;
}
