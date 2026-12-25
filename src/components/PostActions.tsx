"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface PostActionsProps {
  postId: string;
}

export function PostActions({ postId }: PostActionsProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除失败，请稍后重试");
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Link
          href={`/posts/${postId}/edit`}
          className="rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs font-medium text-[#52525B] transition-colors hover:border-[#CBD5E1] hover:text-[#18181B]"
        >
          编辑
        </Link>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={deleting}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
        >
          删除
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        title="确认删除帖子"
        description="确定要删除这篇帖子吗？帖子内容、图片关联和楼层回复都将一并删除，且无法恢复。"
        confirmText="确认删除"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
