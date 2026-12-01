"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SupplierDetailPage({ params }) {
  const { id } = use(params);
  const router = useRouter();

  useEffect(() => {
    router.replace(`/chat/supplier/${id}`);
  }, [id, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}
