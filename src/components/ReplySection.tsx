"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UserAvatar } from "@/components/UserAvatar";

export interface ReplyItem {
  id: string;
  content: string;
  floorNumber: number;
  createdAt: string;
  editedAt: string | null;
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
    hour12: false,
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
  const [error, setError] = useState("");

  // 编辑状态
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // 删除确认弹窗
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  function startEdit(reply: ReplyItem) {
    setEditingId(reply.id);
    setEditContent(reply.content);
    setEditError("");
  }

  async function handleSaveEdit(replyId: string) {
    const trimmed = editContent.trim();
    if (!trimmed) {
      setEditError("回复内容不能为空");
      return;
    }

    setEditSaving(true);
    setEditError("");
    try {
      const res = await fetch(`/api/replies/${replyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: { content: string; editedAt: string | null };
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setEditError(data.error || "保存修改失败");
        return;
      }

      setReplies((prev) =>
        prev.map((item) =>
          item.id === replyId
            ? {
                ...item,
                content: data.reply!.content,
                editedAt: data.reply!.editedAt,
              }
            : item
        )
      );
      setEditingId(null);
      setEditContent("");
      router.refresh();
    } catch {
      setEditError("网络请求失败，请重试");
    } finally {
      setEditSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTargetId) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/replies/${deleteTargetId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除回复失败");
        setDeleteTargetId(null);
        return;
      }

      setReplies((prev) => prev.filter((item) => item.id !== deleteTargetId));
      if (editingId === deleteTargetId) {
        setEditingId(null);
      }
      setDeleteTargetId(null);
      router.refresh();
    } catch {
      setError("网络请求失败，请重试");
      setDeleteTargetId(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-xl border border-[#E5E9F0] bg-white p-6">
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-3">
        <h2 className="text-sm font-semibold text-[#18181B]">
          全部回复（{replies.length}）
        </h2>
      </div>

      {/* 回复列表 */}
      {replies.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#71717A]">
          还没有人回复，来坐沙发吧～
        </div>
      ) : (
        <ul className="divide-y divide-[#F1F5F9]">
          {replies.map((reply) => {
            const isAuthor = currentUserId === reply.author.id;
            const canDelete =
              currentUserId !== null &&
              (isAuthor || currentUserRole === "ADMIN");
            const isEditing = editingId === reply.id;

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
                        {reply.editedAt && (
                          <span className="ml-1.5 text-[#94A3B8]">
                            · 编辑于 {formatReplyTime(reply.editedAt)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {isAuthor && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(reply)}
                        className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-[#F5F7FA] hover:text-[#18181B]"
                      >
                        编辑
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(reply.id)}
                        className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2.5 space-y-2 pl-9">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full resize-y rounded-lg border border-[#3B5BDB]/40 bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
                    />
                    {editError && (
                      <p className="text-xs text-red-600">{editError}</p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={editSaving}
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#E5E9F0] bg-white px-3 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F5F7FA]"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={editSaving}
                        onClick={() => handleSaveEdit(reply.id)}
                        className="rounded-lg bg-[#3B5BDB] px-3 py-1 text-xs font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
                      >
                        {editSaving ? "保存中..." : "保存"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2.5 whitespace-pre-wrap pl-9 text-sm leading-relaxed text-[#27272A]">
                    {reply.content}
                  </p>
                )}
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
            后即可参与回复
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteTargetId !== null}
        title="删除回复"
        description="确定要删除这条回复吗？删除后无法恢复。"
        confirmText="确认删除"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </section>
  );
}
