"use client";

import { OfflineBlocker } from "@/components/OfflineBlocker";

export default function GPayLayout({ children }) {
  return (
    <div className="relative min-h-dvh max-w-[100%] overflow-x-clip bg-background text-foreground">
      <OfflineBlocker />

      <main className="relative max-w-[100%] overflow-x-clip pb-safe" style={{ zIndex: 10 }}>
        {children}
      </main>
    </div>
  );
}
