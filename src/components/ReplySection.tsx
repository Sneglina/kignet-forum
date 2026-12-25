"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";

export interface ReplyItem {
  id: string;
  content: string;
  floorNumber: number;
  isDeleted: boolean;
  createdAt: string;
  author: {
    id: string;
    username: string;
    role: string;
    avatarUrl?: string | null;
  };
}

interface ReplySectionProps {
  postId: string;
  initialReplies: ReplyItem[];
  currentUserId: string | null;
  currentUserRole: string | null;
}

function formatReplyTime(isoString: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}

export function ReplySection({
  postId,
  initialReplies,
  currentUserId,
  currentUserRole,
}: ReplySectionProps) {
  const router = useRouter();
  const [replies, setReplies] = useState<ReplyItem[]>(initialReplies);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const activeCount = replies.filter((r) => !r.isDeleted).length;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch(`/api/posts/${postId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: ReplyItem;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || "发送回复失败，请稍后重试");
        return;
      }

      setReplies((prev) => [...prev, data.reply!]);
      setContent("");
      router.refresh();
    } catch {
      setError("网络请求失败，请重试");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(replyId: string) {
    const confirmed = window.confirm(
      "确定要删除这条回复吗？原楼层号将被保留并显示为已删除。"
    );
    if (!confirmed) return;

    setDeletingId(replyId);
    setError("");
    try {
      const res = await fetch(`/api/replies/${replyId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除回复失败");
        return;
      }

      // 原地标记软删除，不改变其他楼层的 floorNumber
      setReplies((prev) =>
        prev.map((item) =>
          item.id === replyId
            ? { ...item, isDeleted: true, content: "" }
            : item
        )
      );
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-xl border border-[#E5E9F0] bg-white p-6">
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-3">
        <h2 className="text-sm font-semibold text-[#18181B]">
          全部回复（{activeCount}）
        </h2>
        <span className="text-[11px] text-[#71717A]">
          永久楼层号（删除不重排）
        </span>
      </div>

      {/* 回复列表 */}
      {replies.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#71717A]">
          还没有人回复，来坐沙发吧～
        </div>
      ) : (
        <ul className="divide-y divide-[#F1F5F9]">
          {replies.map((reply) => {
            if (reply.isDeleted) {
              return (
                <li
                  key={reply.id}
                  className="flex items-center justify-between py-3.5 text-xs text-[#94A3B8]"
                >
                  <span>该楼层已删除</span>
                  <span>#{reply.floorNumber}</span>
                </li>
              );
            }

            const canDelete =
              currentUserId !== null &&
              (currentUserId === reply.author.id ||
                currentUserRole === "ADMIN");

            return (
              <li key={reply.id} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Link href={`/users/${reply.author.id}`}>
                      <UserAvatar
                        username={reply.author.username}
                        avatarUrl={reply.author.avatarUrl}
                        size="sm"
                      />
                    </Link>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/users/${reply.author.id}`}
                          className="text-xs font-semibold text-[#18181B] hover:text-[#3B5BDB]"
                        >
                          {reply.author.username}
                        </Link>
                        {reply.author.role === "ADMIN" && (
                          <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                            管理员
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#71717A]">
                        #{reply.floorNumber} · {formatReplyTime(reply.createdAt)}
                      </p>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(reply.id)}
                      disabled={deletingId === reply.id}
                      className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      {deletingId === reply.id ? "删除中..." : "删除"}
                    </button>
                  )}
                </div>

                <p className="mt-2.5 whitespace-pre-wrap pl-9 text-sm leading-relaxed text-[#27272A]">
                  {reply.content}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {/* 发表回复表单 */}
      <div className="mt-4 border-t border-[#E5E9F0] pt-4">
        {currentUserId ? (
          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
            <textarea
              rows={3}
              required
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="说点什么吧，友善交流……（最多 2000 字）"
              className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:bg-white focus:ring-2 focus:ring-[#3B5BDB]/15"
            />
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || content.trim().length === 0}
                className="rounded-lg bg-[#3B5BDB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
              >
                {submitting ? "发送中..." : "发表回复"}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F5F7FA] px-4 py-4 text-center text-xs text-[#52525B]">
            <Link
              href="/login"
              className="font-medium text-[#3B5BDB] hover:underline"
            >
              登录
            </Link>{" "}
            或{" "}
            <Link
              href="/register"
              className="font-medium text-[#3B5BDB] hover:underline"
            >
              注册
            </Link>{" "}
            后即可参与盖楼回复
          </div>
        )}
      </div>
    </section>
  );
}
