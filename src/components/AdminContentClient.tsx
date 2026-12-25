"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CATEGORY_MAP, FORUM_CATEGORIES, isValidCategory } from "@/types/forum";

export interface AdminPostRow {
  id: string;
  title: string;
  category: string;
  status: string;
  createdAt: string;
  author: { id: string; username: string };
  replyCount: number;
  imageCount: number;
}

export interface AdminReplyRow {
  id: string;
  content: string;
  floorNumber: number;
  createdAt: string;
  author: { id: string; username: string };
  post: { id: string; title: string };
}

interface AdminContentClientProps {
  initialPosts: AdminPostRow[];
  initialReplies: AdminReplyRow[];
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function AdminContentClient({
  initialPosts,
  initialReplies,
}: AdminContentClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"posts" | "replies">("posts");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [posts, setPosts] = useState<AdminPostRow[]>(initialPosts);
  const [replies, setReplies] = useState<AdminReplyRow[]>(initialReplies);
  const [error, setError] = useState<string | null>(null);

  const [deleteDialog, setDeleteDialog] = useState<
    | { kind: "post"; id: string; label: string }
    | { kind: "reply"; id: string; label: string }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  const filteredPosts =
    categoryFilter === "all"
      ? posts
      : posts.filter((p) => p.category === categoryFilter);

  async function confirmDelete() {
    if (!deleteDialog) return;
    setDeleting(true);
    setError(null);

    try {
      const endpoint =
        deleteDialog.kind === "post"
          ? `/api/posts/${deleteDialog.id}`
          : `/api/replies/${deleteDialog.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "删除失败");
        setDeleteDialog(null);
        return;
      }

      if (deleteDialog.kind === "post") {
        setPosts((prev) => prev.filter((p) => p.id !== deleteDialog.id));
        setReplies((prev) =>
          prev.filter((r) => r.post.id !== deleteDialog.id)
        );
      } else {
        setReplies((prev) => prev.filter((r) => r.id !== deleteDialog.id));
      }

      setDeleteDialog(null);
      router.refresh();
    } catch {
      setError("网络请求失败");
      setDeleteDialog(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9F0] bg-white p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("posts")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "posts"
                ? "bg-[#EEF2FF] text-[#3B5BDB]"
                : "text-[#52525B] hover:bg-[#F5F7FA]"
            }`}
          >
            帖子列表（{posts.length}）
          </button>
          <button
            type="button"
            onClick={() => setTab("replies")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "replies"
                ? "bg-[#EEF2FF] text-[#3B5BDB]"
                : "text-[#52525B] hover:bg-[#F5F7FA]"
            }`}
          >
            最新回复（{replies.length}）
          </button>
        </div>

        {tab === "posts" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                categoryFilter === "all"
                  ? "bg-[#3B5BDB] text-white"
                  : "border border-[#E5E9F0] text-[#52525B] hover:bg-[#F5F7FA]"
              }`}
            >
              全部版块
            </button>
            {FORUM_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  categoryFilter === cat.id
                    ? "bg-[#3B5BDB] text-white"
                    : "border border-[#E5E9F0] text-[#52525B] hover:bg-[#F5F7FA]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {tab === "posts" ? (
        <div className="rounded-xl border border-[#E5E9F0] bg-white">
          {filteredPosts.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A]">
              该筛选条件下暂无帖子。
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {filteredPosts.map((post) => {
                const cat = isValidCategory(post.category)
                  ? CATEGORY_MAP[post.category]
                  : null;
                return (
                  <li
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {cat && (
                          <span className="rounded bg-[#EEF2FF] px-2 py-0.5 font-medium text-[#3B5BDB]">
                            {cat.label}
                          </span>
                        )}
                        {post.status === "DRAFT" && (
                          <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700">
                            草稿
                          </span>
                        )}
                        <span className="text-[#71717A]">
                          {post.author.username} · {formatDate(post.createdAt)} ·{" "}
                          {post.imageCount} 图 · {post.replyCount} 回复
                        </span>
                      </div>
                      <Link
                        href={`/posts/${post.id}`}
                        className="mt-1 block truncate text-sm font-medium text-[#18181B] hover:text-[#3B5BDB]"
                      >
                        {post.title}
                      </Link>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/posts/${post.id}`}
                        className="rounded-lg border border-[#E5E9F0] bg-white px-2.5 py-1 text-xs text-[#52525B] hover:bg-[#F5F7FA]"
                      >
                        查看
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteDialog({
                            kind: "post",
                            id: post.id,
                            label: post.title,
                          })
                        }
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                      >
                        删除
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E5E9F0] bg-white">
          {replies.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A]">
              暂无回复记录。
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {replies.map((reply) => (
                <li
                  key={reply.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                      <span className="font-medium text-[#18181B]">
                        {reply.author.username}
                      </span>
                      <span>
                        {reply.floorNumber > 0
                          ? `#${reply.floorNumber} 楼`
                          : "楼中楼"}
                      </span>
                      <span>· {formatDate(reply.createdAt)}</span>
                      <span>· 所属帖子：</span>
                      <Link
                        href={`/posts/${reply.post.id}`}
                        className="truncate text-[#3B5BDB] hover:underline"
                      >
                        {reply.post.title}
                      </Link>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#27272A]">
                      {reply.content}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDeleteDialog({
                        kind: "reply",
                        id: reply.id,
                        label: reply.content.slice(0, 24),
                      })
                    }
                    className="shrink-0 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    删除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteDialog !== null}
        title={deleteDialog?.kind === "post" ? "删除帖子" : "删除回复"}
        description={
          deleteDialog?.kind === "post"
            ? `确定要删除帖子「${deleteDialog.label}」吗？该帖子的图片、收藏和全部回复都会被永久删除。`
            : `确定要删除这条回复吗？删除后无法恢复。`
        }
        confirmText="确认删除"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteDialog(null)}
      />
    </div>
  );
}
