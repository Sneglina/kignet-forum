"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="rounded-md border border-[#E5E9F0] bg-white px-2.5 py-1 text-xs font-medium text-[#52525B] transition-colors hover:border-[#CBD5E1] hover:text-[#18181B] disabled:opacity-60"
    >
      {loading ? "退出中..." : "退出"}
    </button>
  );
}
