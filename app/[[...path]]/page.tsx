import { notFound } from "next/navigation";
import { catalog, resolveRoute, sections } from "../catalog";
type Props = { params: Promise<{ path?: string[] }> };
export function generateStaticParams() {
  return [
    { path: [] },
    ...sections.map((name) => ({ path: [name.toLowerCase()] })),
    ...catalog.releases.map((r) => ({ path: ["music", r.slug] })),
  ];
}
export async function generateMetadata({ params }: Props) {
  const { path = [] } = await params;
  const route = resolveRoute("/" + path.join("/"));
  return {
    title:
      "Brainstorm | " +
      (route?.release?.title ??
        route?.section ??
        "Independent Electronic Artist"),
  };
}
// The persistent layout owns the visible content through the exit animation.
export default async function Page({ params }: Props) {
  const { path = [] } = await params;
  if (path.length && !resolveRoute("/" + path.join("/"))) notFound();
  return null;
}
