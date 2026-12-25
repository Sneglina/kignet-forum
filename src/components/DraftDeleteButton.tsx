"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface DraftDeleteButtonProps {
  draftId: string;
}

export function DraftDeleteButton({ draftId }: DraftDeleteButtonProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    const confirmed = window.confirm("确定要删除这篇草稿吗？删除后无法恢复。");
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${draftId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        alert(data.error || "删除草稿失败");
        return;
      }
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={deleting}
      className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
    >
      {deleting ? "删除中..." : "删除"}
    </button>
  );
}
