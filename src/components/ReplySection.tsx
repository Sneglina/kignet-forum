"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UserAvatar } from "@/components/UserAvatar";

export interface ReplyAuthor {
  id: string;
  username: string;
  role: string;
  avatarUrl: string | null;
}

export interface ChildReplyItem {
  id: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  author: ReplyAuthor;
  replyToUser: { id: string; username: string } | null;
}

export interface TopReplyItem {
  id: string;
  content: string;
  floorNumber: number;
  createdAt: string;
  editedAt: string | null;
  author: ReplyAuthor;
  children: ChildReplyItem[];
}

interface ReplySectionProps {
  postId: string;
  initialReplies: TopReplyItem[];
  currentUserId: string | null;
  currentUserRole: string | null;
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function ReplySection({
  postId,
  initialReplies,
  currentUserId,
  currentUserRole,
}: ReplySectionProps) {
  const router = useRouter();
  const [replies, setReplies] = useState<TopReplyItem[]>(initialReplies);

  // 底部主回复框
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 楼中楼回复状态
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    floorNumber: number;
    replyToUser: { id: string; username: string } | null;
  } | null>(null);
  const [subContent, setSubContent] = useState("");
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  // 行内编辑状态（主楼层与楼中楼共用）
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // 自定义确认删除弹窗状态
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    parentId: string | null;
    hasChildren: boolean;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const totalCount = replies.reduce(
    (sum, item) => sum + 1 + item.children.length,
    0
  );

  async function handleMainSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmed = content.trim();
    if (!trimmed) {
      setError("回复内容不能为空");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${postId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: Omit<TopReplyItem, "children">;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || "发表回复失败");
        return;
      }

      setReplies((prev) => [...prev, { ...data.reply!, children: [] }]);
      setContent("");
      router.refresh();
    } catch {
      setError("网络请求失败，请检查连接后重试");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubSubmit(event: FormEvent) {
    event.preventDefault();
    if (!replyTarget) return;
    setSubError(null);

    const trimmed = subContent.trim();
    if (!trimmed) {
      setSubError("回复内容不能为空");
      return;
    }

    setSubSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${postId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          parentId: replyTarget.parentId,
          replyToUserId: replyTarget.replyToUser?.id ?? undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: ChildReplyItem;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setSubError(data.error || "发表回复失败");
        return;
      }

      const created = data.reply;
      const targetParentId = replyTarget.parentId;
      setReplies((prev) =>
        prev.map((floor) =>
          floor.id === targetParentId
            ? { ...floor, children: [...floor.children, created] }
            : floor
        )
      );
      setSubContent("");
      setReplyTarget(null);
      router.refresh();
    } catch {
      setSubError("网络请求失败，请检查连接后重试");
    } finally {
      setSubSubmitting(false);
    }
  }

  function startEdit(id: string, currentText: string) {
    setEditingId(id);
    setEditContent(currentText);
    setEditError(null);
  }

  async function handleEditSave(replyId: string, parentId: string | null) {
    setEditError(null);
    const trimmed = editContent.trim();
    if (!trimmed) {
      setEditError("回复内容不能为空");
      return;
    }

    setEditSaving(true);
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

      const updatedContent = data.reply.content;
      const updatedEditedAt = data.reply.editedAt;

      setReplies((prev) =>
        prev.map((floor) => {
          if (!parentId && floor.id === replyId) {
            return {
              ...floor,
              content: updatedContent,
              editedAt: updatedEditedAt,
            };
          }
          if (parentId && floor.id === parentId) {
            return {
              ...floor,
              children: floor.children.map((child) =>
                child.id === replyId
                  ? {
                      ...child,
                      content: updatedContent,
                      editedAt: updatedEditedAt,
                    }
                  : child
              ),
            };
          }
          return floor;
        })
      );

      setEditingId(null);
      setEditContent("");
      router.refresh();
    } catch {
      setEditError("网络请求失败，请稍后重试");
    } finally {
      setEditSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/replies/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "删除回复失败");
        setDeleteTarget(null);
        return;
      }

      const { id, parentId } = deleteTarget;
      if (!parentId) {
        setReplies((prev) => prev.filter((floor) => floor.id !== id));
      } else {
        setReplies((prev) =>
          prev.map((floor) =>
            floor.id === parentId
              ? {
                  ...floor,
                  children: floor.children.filter((child) => child.id !== id),
                }
              : floor
          )
        );
      }

      if (replyTarget?.parentId === id) {
        setReplyTarget(null);
      }
      if (editingId === id) {
        setEditingId(null);
      }

      setDeleteTarget(null);
      router.refresh();
    } catch {
      setError("网络请求失败，请稍后重试");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-xl border border-[#E5E9F0] bg-white p-6">
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-3.5">
        <h2 className="text-sm font-semibold text-[#18181B]">
          全部回复（{totalCount}）
        </h2>
        <span className="text-xs text-[#71717A]">
          楼层号永久锁定 · 支持楼中楼互动
        </span>
      </div>

      {replies.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#71717A]">
          还没有回复，来抢个沙发吧。
        </div>
      ) : (
        <ul className="divide-y divide-[#F1F5F9]">
          {replies.map((reply) => {
            const isAuthor = currentUserId === reply.author.id;
            const canDelete = isAuthor || currentUserRole === "ADMIN";
            const isEditing = editingId === reply.id;
            const isReplyingHere = replyTarget?.parentId === reply.id;

            return (
              <li key={reply.id} className="py-4 first:pt-4">
                {/* 主楼层头部 */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-[#F5F7FA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#52525B]">
                      #{reply.floorNumber} 楼
                    </span>
                    <Link
                      href={`/users/${reply.author.id}`}
                      className="flex items-center gap-1.5 font-medium text-[#18181B] hover:text-[#3B5BDB]"
                    >
                      <UserAvatar
                        username={reply.author.username}
                        avatarUrl={reply.author.avatarUrl}
                        size="xs"
                      />
                      {reply.author.username}
                    </Link>
                    {reply.author.role === "ADMIN" && (
                      <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                        管理员
                      </span>
                    )}
                    <span className="text-[#71717A]">
                      {formatDateTime(reply.createdAt)}
                    </span>
                    {reply.editedAt && (
                      <span className="text-[11px] text-[#94A3B8]">
                        · 编辑于 {formatDateTime(reply.editedAt)}
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {currentUserId && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget({
                            parentId: reply.id,
                            floorNumber: reply.floorNumber,
                            replyToUser: null,
                          });
                          setSubContent("");
                          setSubError(null);
                        }}
                        className="text-xs text-[#71717A] transition-colors hover:text-[#3B5BDB]"
                      >
                        回复
                      </button>
                    )}
                    {isAuthor && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(reply.id, reply.content)}
                        className="text-xs text-[#71717A] transition-colors hover:text-[#18181B]"
                      >
                        编辑
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            id: reply.id,
                            parentId: null,
                            hasChildren: reply.children.length > 0,
                          })
                        }
                        className="text-xs text-[#71717A] transition-colors hover:text-red-600"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>

                {/* 主楼层正文或编辑框 */}
                {isEditing ? (
                  <div className="mt-2.5 space-y-2">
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
                    <div className="flex items-center justify-end gap-2">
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
                        onClick={() => handleEditSave(reply.id, null)}
                        className="rounded-lg bg-[#3B5BDB] px-3 py-1 text-xs font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
                      >
                        {editSaving ? "保存中..." : "保存修改"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-[#27272A]">
                    {reply.content}
                  </p>
                )}

                {/* 楼中楼列表与回复输入框 */}
                {(reply.children.length > 0 || isReplyingHere) && (
                  <div className="mt-3 rounded-lg border border-[#E5E9F0]/80 bg-[#F8FAFC] px-3.5 py-2.5">
                    {reply.children.length > 0 && (
                      <ul className="divide-y divide-[#E5E9F0]/70">
                        {reply.children.map((child) => {
                          const isChildAuthor =
                            currentUserId === child.author.id;
                          const canDeleteChild =
                            isChildAuthor || currentUserRole === "ADMIN";
                          const isChildEditing = editingId === child.id;

                          return (
                            <li
                              key={child.id}
                              className="py-2.5 first:pt-0.5 last:pb-0.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                    <Link
                                      href={`/users/${child.author.id}`}
                                      className="flex items-center gap-1 font-medium text-[#18181B] hover:text-[#3B5BDB]"
                                    >
                                      <UserAvatar
                                        username={child.author.username}
                                        avatarUrl={child.author.avatarUrl}
                                        size="xs"
                                      />
                                      {child.author.username}
                                    </Link>
                                    {child.author.role === "ADMIN" && (
                                      <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                                        管理员
                                      </span>
                                    )}
                                    {child.replyToUser && (
                                      <>
                                        <span className="text-[#71717A]">
                                          回复
                                        </span>
                                        <Link
                                          href={`/users/${child.replyToUser.id}`}
                                          className="font-medium text-[#3B5BDB] hover:underline"
                                        >
                                          @{child.replyToUser.username}
                                        </Link>
                                      </>
                                    )}
                                    <span className="text-[11px] text-[#71717A]">
                                      · {formatDateTime(child.createdAt)}
                                    </span>
                                    {child.editedAt && (
                                      <span className="text-[11px] text-[#94A3B8]">
                                        · 编辑于{" "}
                                        {formatDateTime(child.editedAt)}
                                      </span>
                                    )}
                                  </div>

                                  {isChildEditing ? (
                                    <div className="mt-2 space-y-2">
                                      <textarea
                                        rows={2}
                                        maxLength={2000}
                                        value={editContent}
                                        onChange={(e) =>
                                          setEditContent(e.target.value)
                                        }
                                        className="w-full resize-y rounded-lg border border-[#3B5BDB]/40 bg-white px-2.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB]"
                                      />
                                      {editError && (
                                        <p className="text-xs text-red-600">
                                          {editError}
                                        </p>
                                      )}
                                      <div className="flex items-center justify-end gap-2">
                                        <button
                                          type="button"
                                          disabled={editSaving}
                                          onClick={() => setEditingId(null)}
                                          className="rounded-md border border-[#E5E9F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52525B] hover:bg-[#F5F7FA]"
                                        >
                                          取消
                                        </button>
                                        <button
                                          type="button"
                                          disabled={editSaving}
                                          onClick={() =>
                                            handleEditSave(child.id, reply.id)
                                          }
                                          className="rounded-md bg-[#3B5BDB] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
                                        >
                                          {editSaving ? "保存中..." : "保存"}
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-6 text-[#27272A]">
                                      {child.content}
                                    </p>
                                  )}
                                </div>

                                <div className="flex shrink-0 items-center gap-2 text-[11px]">
                                  {currentUserId && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReplyTarget({
                                          parentId: reply.id,
                                          floorNumber: reply.floorNumber,
                                          replyToUser: {
                                            id: child.author.id,
                                            username: child.author.username,
                                          },
                                        });
                                        setSubContent("");
                                        setSubError(null);
                                      }}
                                      className="text-[#71717A] transition-colors hover:text-[#3B5BDB]"
                                    >
                                      回复
                                    </button>
                                  )}
                                  {isChildAuthor && !isChildEditing && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startEdit(child.id, child.content)
                                      }
                                      className="text-[#71717A] transition-colors hover:text-[#18181B]"
                                    >
                                      编辑
                                    </button>
                                  )}
                                  {canDeleteChild && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          id: child.id,
                                          parentId: reply.id,
                                          hasChildren: false,
                                        })
                                      }
                                      className="text-[#71717A] transition-colors hover:text-red-600"
                                    >
                                      删除
                                    </button>
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {/* 行内楼中楼输入框 */}
                    {isReplyingHere && (
                      <form
                        onSubmit={handleSubSubmit}
                        className={`${
                          reply.children.length > 0
                            ? "mt-2.5 border-t border-[#E5E9F0] pt-2.5"
                            : ""
                        } space-y-2`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                          <span>
                            {replyTarget.replyToUser
                              ? `回复 @${replyTarget.replyToUser.username}`
                              : `回复 #${reply.floorNumber} 楼`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReplyTarget(null)}
                            className="text-[#71717A] hover:text-[#18181B]"
                          >
                            取消
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={2000}
                          autoFocus
                          value={subContent}
                          onChange={(e) => setSubContent(e.target.value)}
                          placeholder={
                            replyTarget.replyToUser
                              ? `回复 @${replyTarget.replyToUser.username}...`
                              : `回复 #${reply.floorNumber} 楼...`
                          }
                          className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
                        />
                        {subError && (
                          <p className="text-xs text-red-600">{subError}</p>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={subSubmitting}
                            className="rounded-lg bg-[#3B5BDB] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
                          >
                            {subSubmitting ? "发送中..." : "发送回复"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* 底部主回复框 */}
      <div className="mt-5 border-t border-[#E5E9F0] pt-5">
        {currentUserId ? (
          <form onSubmit={handleMainSubmit} className="space-y-3">
            <label
              htmlFor="reply-input"
              className="block text-xs font-medium text-[#52525B]"
            >
              发表新楼层回复
            </label>
            <textarea
              id="reply-input"
              rows={3}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="友善交流，分享你的想法……"
              className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:bg-white focus:ring-2 focus:ring-[#3B5BDB]/15"
            />

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#71717A]">
                {content.length} / 2000 字
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#3B5BDB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
              >
                {submitting ? "发送中..." : "发表回复"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F5F7FA] px-4 py-3 text-xs text-[#52525B]">
            <span>登录后即可参与讨论和盖楼回复。</span>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-md border border-[#E5E9F0] bg-white px-3 py-1 font-medium text-[#18181B] hover:bg-[#EEF2FF]"
              >
                登录
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-[#3B5BDB] px-3 py-1 font-medium text-white hover:bg-[#314DC0]"
              >
                注册
              </Link>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除回复"
        description={
          deleteTarget?.parentId
            ? "确定要删除这条楼中楼回复吗？删除后将无法恢复。"
            : deleteTarget?.hasChildren
            ? "确定要删除这条楼层回复吗？该楼层及其下方的楼中楼回复都会被直接删除，其余楼层号保持不变。"
            : "确定要删除这条楼层回复吗？删除后不会保留占位，其余楼层号保持不变。"
        }
        confirmText="确认删除"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
