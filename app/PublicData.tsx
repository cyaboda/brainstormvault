"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { catalog, type Catalog } from "./catalog";
const PublicData = createContext(catalog);
export const useCatalog = () => useContext(PublicData);
export function CatalogProvider({
  initial,
  active,
  children,
}: {
  initial: Catalog;
  active: boolean;
  children: React.ReactNode;
}) {
  const [data, set] = useState(initial);
  const path = usePathname();
  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/catalog-data", {
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (res.ok) set(await res.json());
      } catch {
        /* Keep the last published snapshot on network failure. */
      }
    };
    if (path !== "/") void refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ctrl.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, active]);
  return <PublicData.Provider value={data}>{children}</PublicData.Provider>;
}
