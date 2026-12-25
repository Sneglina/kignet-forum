"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface BookmarkButtonProps {
  postId: string;
  initialBookmarked: boolean;
  initialCount: number;
  isLoggedIn: boolean;
}

export function BookmarkButton({
  postId,
  initialBookmarked,
  initialCount,
  isLoggedIn,
}: BookmarkButtonProps) {
  const router = useRouter();
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [count, setCount] = useState(initialCount);
  const [loading, setLoading] = useState(false);

  async function handleToggle() {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}/bookmark`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        bookmarked?: boolean;
        count?: number;
        error?: string;
      };
      if (!res.ok) {
        alert(data.error || "收藏操作失败");
        return;
      }
      if (typeof data.bookmarked === "boolean") {
        setBookmarked(data.bookmarked);
      }
      if (typeof data.count === "number") {
        setCount(data.count);
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
        bookmarked
          ? "border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB]"
          : "border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1] hover:text-[#18181B]"
      }`}
    >
      <span>{bookmarked ? "★ 已收藏" : "☆ 收藏"}</span>
      <span className="text-[11px] opacity-80">{count}</span>
    </button>
  );
}
