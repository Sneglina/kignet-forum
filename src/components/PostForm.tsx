"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useState } from "react";
import {
  FORUM_CATEGORIES,
  type PostCategory,
  type PostStatus,
} from "@/types/forum";

interface PostFormProps {
  mode: "create" | "edit";
  postId?: string;
  defaultCategory?: PostCategory;
  initialData?: {
    title: string;
    content: string;
    category: PostCategory;
    status: PostStatus;
    imageUrls: string[];
  };
}

export function PostForm({
  mode,
  postId,
  defaultCategory = "photos",
  initialData,
}: PostFormProps) {
  const router = useRouter();
  const isEdit = mode === "edit";

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [content, setContent] = useState(initialData?.content ?? "");
  const [category, setCategory] = useState<PostCategory>(
    initialData?.category ?? defaultCategory
  );
  const [imageUrls, setImageUrls] = useState<string[]>(
    initialData?.imageUrls ?? []
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const remaining = 9 - imageUrls.length;
    if (remaining <= 0) {
      setError("每篇帖子最多上传 9 张图片");
      event.target.value = "";
      return;
    }

    setError("");
    setUploading(true);
    try {
      const formData = new FormData();
      for (const file of files.slice(0, remaining)) {
        formData.append("files", file);
      }

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        urls?: string[];
        error?: string;
      };

      if (!res.ok || !data.urls) {
        setError(data.error || "图片上传失败");
        return;
      }

      setImageUrls((prev) => [...prev, ...data.urls!].slice(0, 9));
    } catch {
      setError("上传请求失败，请重试");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function removeImage(index: number) {
    setImageUrls((prev) => prev.filter((_, i) => i !== index));
  }

  async function submitWithStatus(targetStatus: PostStatus) {
    setError("");
    setSubmitting(true);

    try {
      const endpoint = isEdit && postId ? `/api/posts/${postId}` : "/api/posts";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          category,
          status: targetStatus,
          imageUrls,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        post?: { id: string; author?: { id: string } };
        error?: string;
      };

      if (!res.ok || !data.post) {
        setError(data.error || "保存失败，请检查输入");
        return;
      }

      if (targetStatus === "DRAFT" && data.post.author?.id) {
        router.push(`/users/${data.post.author.id}?tab=drafts`);
      } else {
        router.push(`/posts/${data.post.id}`);
      }
      router.refresh();
    } catch {
      setError("网络请求失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submitWithStatus("PUBLISHED");
  }

  return (
    <form
      onSubmit={handleSubmit}
      autoComplete="off"
      className="mx-auto max-w-3xl space-y-5 rounded-xl border border-[#E5E9F0] bg-white p-6"
    >
      <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-[#18181B]">
              {isEdit ? "编辑帖子" : "发布新帖子"}
            </h1>
            {isEdit && initialData?.status === "DRAFT" && (
              <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200">
                草稿
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#71717A]">
            支持发布美照返图（最多 9 张）、普通讨论或先保存为草稿
          </p>
        </div>
        <Link
          href={isEdit && postId ? `/posts/${postId}` : "/"}
          className="text-xs font-medium text-[#71717A] hover:text-[#18181B]"
        >
          取消返回
        </Link>
      </div>

      {/* 版块选择 */}
      <div>
        <label className="mb-2 block text-sm font-medium text-[#18181B]">
          选择版块
        </label>
        <div className="flex flex-wrap gap-2">
          {FORUM_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB]"
                    : "border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 标题 */}
      <div>
        <label
          htmlFor="post-title"
          className="mb-1.5 block text-sm font-medium text-[#18181B]"
        >
          标题
        </label>
        <input
          id="post-title"
          type="text"
          required
          minLength={2}
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="写一个清晰的标题（2–80 字）"
          className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2.5 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
        />
      </div>

      {/* 正文 */}
      <div>
        <label
          htmlFor="post-content"
          className="mb-1.5 block text-sm font-medium text-[#18181B]"
        >
          正文内容
        </label>
        <textarea
          id="post-content"
          rows={7}
          maxLength={10000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="分享拍摄心情、角色故事、日常闲聊或遇到的问题……（若已上传图片，正文可简短）"
          className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
        />
      </div>

      {/* 图片上传 */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium text-[#18181B]">
            图片上传（{imageUrls.length} / 9）
          </label>
          <span className="text-[11px] text-[#71717A]">
            支持 JPG / PNG / WebP / GIF，单张 ≤ 5MB
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {imageUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative aspect-square overflow-hidden rounded-lg border border-[#E5E9F0] bg-[#F5F7FA]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`已上传图片 ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-xs text-white opacity-90 transition-opacity hover:bg-black"
                aria-label="移除图片"
              >
                ×
              </button>
              {idx === 0 && (
                <span className="absolute bottom-1.5 left-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                  封面
                </span>
              )}
            </div>
          ))}

          {imageUrls.length < 9 && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F5F7FA] text-center transition-colors hover:border-[#3B5BDB] hover:bg-[#EEF2FF]/50">
              <span className="text-xl text-[#71717A]">
                {uploading ? "…" : "+"}
              </span>
              <span className="mt-1 text-[11px] font-medium text-[#52525B]">
                {uploading ? "上传中" : "添加图片"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={uploading}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E9F0] pt-4">
        <Link
          href={isEdit && postId ? `/posts/${postId}` : "/"}
          className="rounded-lg border border-[#E5E9F0] bg-white px-4 py-2 text-sm font-medium text-[#52525B] transition-colors hover:bg-[#F5F7FA]"
        >
          取消
        </Link>
        {(!isEdit || initialData?.status === "DRAFT") && (
          <button
            type="button"
            onClick={() => void submitWithStatus("DRAFT")}
            disabled={submitting || uploading || title.trim().length < 2}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9] disabled:opacity-60"
          >
            存为草稿
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || uploading}
          className="rounded-lg bg-[#3B5BDB] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
        >
          {submitting
            ? isEdit
              ? "保存中..."
              : "发布中..."
            : isEdit && initialData?.status === "PUBLISHED"
            ? "保存修改"
            : "发布帖子"}
        </button>
      </div>
    </form>
  );
}
