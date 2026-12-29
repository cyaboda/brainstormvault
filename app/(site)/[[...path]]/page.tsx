import { notFound } from "next/navigation";
import { resolveRoute } from "../../catalog";
import { currentCatalog } from "../../../lib/public";
type Props = { params: Promise<{ path?: string[] }> };
export async function generateMetadata({ params }: Props) {
  const { path = [] } = await params;
  const data = await currentCatalog();
  const route = resolveRoute("/" + path.join("/"), data);
  const m = data.meta;
  const title =
    (m?.title || "Brainstorm") +
    " | " +
    (route?.release?.title ??
      route?.section ??
      "Independent Electronic Artist");
  return {
    title,
    description: m?.description,
    keywords: m?.keywords,
    openGraph: m
      ? {
          title: m.og || title,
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
