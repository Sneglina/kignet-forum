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
  avatarUrl?: string | null;
}

export interface ChildReplyItem {
  id: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  author: ReplyAuthor;
  replyToUser: { id: string; username: string } | null;
}

export interface ReplyItem {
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
  initialReplies: ReplyItem[];
  currentUserId: string | null;
  currentUserRole: string | null;
}

const DEFAULT_VISIBLE_CHILDREN = 3;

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

  // 底部主回复框
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // 楼中楼展开状态（默认每楼最多展示 3 条）
  const [expandedFloors, setExpandedFloors] = useState<Record<string, boolean>>(
    {}
  );

  // 楼中楼行内回复状态
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    floorNumber: number;
    replyToUser: { id: string; username: string } | null;
  } | null>(null);
  const [subContent, setSubContent] = useState("");
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subError, setSubError] = useState("");

  // 行内编辑状态（主楼层与楼中楼共用）
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editOriginalContent, setEditOriginalContent] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // 删除确认弹窗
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
        reply?: Omit<ReplyItem, "children">;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || "发送回复失败，请稍后重试");
        return;
      }

      setReplies((prev) => [...prev, { ...data.reply!, children: [] }]);
      setContent("");
      router.refresh();
    } catch {
      setError("网络请求失败，请重试");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubSubmit(event: FormEvent) {
    event.preventDefault();
    if (!replyTarget) return;
    setSubError("");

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
        setSubError(data.error || "发送回复失败，请稍后重试");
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
      setExpandedFloors((prev) => ({ ...prev, [targetParentId]: true }));
      setSubContent("");
      setReplyTarget(null);
      router.refresh();
    } catch {
      setSubError("网络请求失败，请重试");
    } finally {
      setSubSubmitting(false);
    }
  }

  function startEdit(id: string, currentText: string) {
    setEditingId(id);
    setEditOriginalContent(currentText);
    setEditContent(currentText);
    setEditError("");
  }

  async function handleSaveEdit(replyId: string, parentId: string | null) {
    const trimmed = editContent.trim();
    if (!trimmed) {
      setEditError("回复内容不能为空");
      return;
    }

    // 无实质变动时直接收起编辑框，不发请求也不更新编辑时间
    if (trimmed === editOriginalContent.trim()) {
      setEditingId(null);
      setEditContent("");
      setEditOriginalContent("");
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

      const nextContent = data.reply.content;
      const nextEditedAt = data.reply.editedAt;

      setReplies((prev) =>
        prev.map((floor) => {
          if (!parentId && floor.id === replyId) {
            return { ...floor, content: nextContent, editedAt: nextEditedAt };
          }
          if (parentId && floor.id === parentId) {
            return {
              ...floor,
              children: floor.children.map((child) =>
                child.id === replyId
                  ? { ...child, content: nextContent, editedAt: nextEditedAt }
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
      setEditError("网络请求失败，请重试");
    } finally {
      setEditSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/replies/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除回复失败");
        setDeleteTarget(null);
        return;
      }

      const { id, parentId } = deleteTarget;
      if (!parentId) {
        setReplies((prev) => prev.filter((item) => item.id !== id));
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

      if (editingId === id) {
        setEditingId(null);
      }
      if (replyTarget?.parentId === id) {
        setReplyTarget(null);
      }
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setError("网络请求失败，请重试");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-xl border border-[#E5E9F0] bg-white p-6">
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-3">
        <h2 className="text-sm font-semibold text-[#18181B]">
          全部回复（{totalCount}）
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
            const isReplyingHere = replyTarget?.parentId === reply.id;

            const isExpanded = Boolean(expandedFloors[reply.id]);
            const visibleChildren = isExpanded
              ? reply.children
              : reply.children.slice(0, DEFAULT_VISIBLE_CHILDREN);
            const hiddenCount = reply.children.length - visibleChildren.length;

            return (
              <li key={reply.id} className="py-4">
                {/* 主楼层头部（原版大头像 + 双行头） */}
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
                          setSubError("");
                        }}
                        className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-[#F5F7FA] hover:text-[#3B5BDB]"
                      >
                        回复
                      </button>
                    )}
                    {isAuthor && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(reply.id, reply.content)}
                        className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-[#F5F7FA] hover:text-[#18181B]"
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
                        className="rounded px-2 py-1 text-[11px] text-[#71717A] transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>

                {/* 主楼层正文或行内编辑 */}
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
                        onClick={() => handleSaveEdit(reply.id, null)}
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

                {/* 方案 1：无框左缩进 + 左侧细引导线楼中楼 */}
                {(reply.children.length > 0 || isReplyingHere) && (
                  <div className="ml-9 mt-3 space-y-3 border-l-2 border-[#E5E9F0] pl-3.5">
                    {visibleChildren.map((child) => {
                      const isChildAuthor = currentUserId === child.author.id;
                      const canDeleteChild =
                        currentUserId !== null &&
                        (isChildAuthor || currentUserRole === "ADMIN");
                      const isChildEditing = editingId === child.id;

                      return (
                        <div key={child.id}>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <Link
                              href={`/users/${child.author.id}`}
                              className="flex items-center gap-1.5 font-semibold text-[#18181B] hover:text-[#3B5BDB]"
                            >
                              <UserAvatar
                                username={child.author.username}
                                avatarUrl={child.author.avatarUrl}
                                size="xs"
                              />
                              <span>{child.author.username}</span>
                            </Link>
                            {child.author.role === "ADMIN" && (
                              <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                                管理员
                              </span>
                            )}
                            {child.replyToUser && (
                              <>
                                <span className="text-[#71717A]">回复</span>
                                <Link
                                  href={`/users/${child.replyToUser.id}`}
                                  className="font-medium text-[#3B5BDB] hover:underline"
                                >
                                  @{child.replyToUser.username}
                                </Link>
                              </>
                            )}
                          </div>

                          {isChildEditing ? (
                            <div className="mt-1.5 space-y-2 pl-6">
                              <textarea
                                rows={2}
                                maxLength={2000}
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full resize-y rounded-lg border border-[#3B5BDB]/40 bg-white px-2.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB]"
                              />
                              {editError && (
                                <p className="text-xs text-red-600">
                                  {editError}
                                </p>
                              )}
                              <div className="flex justify-end gap-2">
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
                                    handleSaveEdit(child.id, reply.id)
                                  }
                                  className="rounded-md bg-[#3B5BDB] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
                                >
                                  {editSaving ? "保存中..." : "保存"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-1 whitespace-pre-wrap pl-6 text-[13px] leading-relaxed text-[#27272A]">
                              {child.content}
                            </p>
                          )}

                          <div className="mt-1 flex flex-wrap items-center gap-3 pl-6 text-[11px] text-[#71717A]">
                            <span>{formatReplyTime(child.createdAt)}</span>
                            {child.editedAt && (
                              <span className="text-[#94A3B8]">
                                编辑于 {formatReplyTime(child.editedAt)}
                              </span>
                            )}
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
                                  setSubError("");
                                }}
                                className="transition-colors hover:text-[#3B5BDB]"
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
                                className="transition-colors hover:text-[#18181B]"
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
                                className="transition-colors hover:text-red-600"
                              >
                                删除
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* 超过 3 条折叠 / 展开切换 */}
                    {reply.children.length > DEFAULT_VISIBLE_CHILDREN && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFloors((prev) => ({
                              ...prev,
                              [reply.id]: !prev[reply.id],
                            }))
                          }
                          className="text-xs font-medium text-[#3B5BDB] hover:underline"
                        >
                          {hiddenCount > 0
                            ? `展开其余 ${hiddenCount} 条回复`
                            : "收起回复"}
                        </button>
                      </div>
                    )}

                    {/* 行内楼中楼回复框 */}
                    {isReplyingHere && (
                      <form onSubmit={handleSubSubmit} className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                          <span>
                            {replyTarget.replyToUser
                              ? `回复 @${replyTarget.replyToUser.username}`
                              : `回复 #${reply.floorNumber}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReplyTarget(null)}
                            className="hover:text-[#18181B]"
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
                              ? `回复 @${replyTarget.replyToUser.username}……`
                              : `回复 #${reply.floorNumber}……`
                          }
                          className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-2 text-xs text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:bg-white focus:ring-2 focus:ring-[#3B5BDB]/15"
                        />
                        {subError && (
                          <p className="text-xs text-red-600">{subError}</p>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={subSubmitting || subContent.trim().length === 0}
                            className="rounded-lg bg-[#3B5BDB] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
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
        open={deleteTarget !== null}
        title="删除回复"
        description={
          deleteTarget?.hasChildren
            ? "确定要删除这条回复吗？该楼层下的楼中楼也会一并删除，删除后无法恢复。"
            : "确定要删除这条回复吗？删除后无法恢复。"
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
