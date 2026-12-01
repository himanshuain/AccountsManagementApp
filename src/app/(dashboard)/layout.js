"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function LegacyDashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const redirectMap = {
      "/": "/", 
      "/suppliers": "/", 
      "/customers": "/", 
      "/transactions": "/",
      "/reports": "/settings", 
    };

    if (pathname.startsWith("/suppliers/")) {
      const id = pathname.split("/").pop();
      router.replace(`/person/supplier/${id}`);
      return;
    }

    const newPath = redirectMap[pathname];
    if (newPath && pathname !== newPath) {
      router.replace(newPath);
      return;
    }
  }, [pathname, router]);

  return null;
}
