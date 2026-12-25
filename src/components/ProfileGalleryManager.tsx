"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export interface AlbumPhotoItem {
  id: string;
  url: string;
  caption: string | null;
  createdAt: string;
}

export interface AlbumItem {
  id: string;
  name: string;
  isHidden: boolean;
  photos: AlbumPhotoItem[];
}

export interface PostPhotoItem {
  id: string;
  url: string;
  postId: string;
  postTitle: string;
}

interface ProfileGalleryManagerProps {
  isSelf: boolean;
  initialHideGallery: boolean;
  initialAlbums: AlbumItem[];
  postPhotos: PostPhotoItem[];
}

interface LightboxPhoto {
  url: string;
  label: string;
  postId?: string;
}

export function ProfileGalleryManager({
  isSelf,
  initialHideGallery,
  initialAlbums,
  postPhotos,
}: ProfileGalleryManagerProps) {
  const router = useRouter();
  const [hideGallery, setHideGallery] = useState(initialHideGallery);
  const [togglingGlobal, setTogglingGlobal] = useState(false);

  const [albums, setAlbums] = useState<AlbumItem[]>(initialAlbums);
  const [activeFilter, setActiveFilter] = useState<string>("all");

  // 新建分组
  const [newAlbumName, setNewAlbumName] = useState("");
  const [newAlbumHidden, setNewAlbumHidden] = useState(false);
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  // 重命名分组
  const [renamingAlbumId, setRenamingAlbumId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [savingRename, setSavingRename] = useState(false);

  // 上传与操作提示
  const [uploadingAlbumId, setUploadingAlbumId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // 删除确认弹窗
  const [deleteDialog, setDeleteDialog] = useState<
    | { kind: "album"; albumId: string; name: string }
    | { kind: "photo"; albumId: string; photoId: string }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  // 大图灯箱
  const [lightboxList, setLightboxList] = useState<LightboxPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + lightboxList.length) % lightboxList.length
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % lightboxList.length
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, lightboxList.length]);

  // 访客视角且主人已全局隐藏图集
  if (!isSelf && hideGallery) {
    return (
      <div className="py-12 text-center text-xs text-[#71717A]">
        该用户已隐藏全部图集，暂不对外展示。
      </div>
    );
  }

  async function handleToggleGlobalHide() {
    setTogglingGlobal(true);
    setFeedback(null);
    const nextValue = !hideGallery;
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hideGallery: nextValue }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "更新隐私设置失败" });
        return;
      }
      setHideGallery(nextValue);
      setFeedback({
        type: "ok",
        text: nextValue
          ? "已对外隐藏全部图集（仅你自己可见）"
          : "已恢复公开展示未隐藏的图集分组",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
    } finally {
      setTogglingGlobal(false);
    }
  }

  async function handleCreateAlbum(event: FormEvent) {
    event.preventDefault();
    const trimmed = newAlbumName.trim();
    if (!trimmed) {
      setFeedback({ type: "err", text: "请输入相册分组名称" });
      return;
    }

    setCreatingAlbum(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, isHidden: newAlbumHidden }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        album?: AlbumItem;
        error?: string;
      };
      if (!res.ok || !data.album) {
        setFeedback({ type: "err", text: data.error || "创建分组失败" });
        return;
      }

      setAlbums((prev) => [data.album!, ...prev]);
      setNewAlbumName("");
      setNewAlbumHidden(false);
      setActiveFilter(data.album.id);
      setFeedback({ type: "ok", text: `已创建分组「${data.album.name}」` });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
    } finally {
      setCreatingAlbum(false);
    }
  }

  async function handleToggleAlbumHidden(album: AlbumItem) {
    setFeedback(null);
    const nextHidden = !album.isHidden;
    try {
      const res = await fetch(`/api/albums/${album.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isHidden: nextHidden }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "切换分组可见性失败" });
        return;
      }

      setAlbums((prev) =>
        prev.map((item) =>
          item.id === album.id ? { ...item, isHidden: nextHidden } : item
        )
      );
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
    }
  }

  async function handleSaveRename(albumId: string) {
    const trimmed = renameText.trim();
    if (!trimmed) {
      setFeedback({ type: "err", text: "分组名称不能为空" });
      return;
    }

    setSavingRename(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/albums/${albumId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "重命名失败" });
        return;
      }

      setAlbums((prev) =>
        prev.map((item) =>
          item.id === albumId ? { ...item, name: trimmed } : item
        )
      );
      setRenamingAlbumId(null);
      setRenameText("");
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
    } finally {
      setSavingRename(false);
    }
  }

  async function handleUploadPhotos(
    albumId: string,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploadingAlbumId(albumId);
    setFeedback(null);
    try {
      const formData = new FormData();
      const selected = Array.from(files).slice(0, 9);
      for (const file of selected) {
        formData.append("files", file);
      }

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = (await uploadRes.json().catch(() => ({}))) as {
        urls?: string[];
        error?: string;
      };
      if (!uploadRes.ok || !uploadData.urls || uploadData.urls.length === 0) {
        setFeedback({ type: "err", text: uploadData.error || "图片上传失败" });
        return;
      }

      const saveRes = await fetch(`/api/albums/${albumId}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: uploadData.urls }),
      });
      const saveData = (await saveRes.json().catch(() => ({}))) as {
        photos?: AlbumPhotoItem[];
        error?: string;
      };
      if (!saveRes.ok || !saveData.photos) {
        setFeedback({ type: "err", text: saveData.error || "保存到相册失败" });
        return;
      }

      setAlbums((prev) =>
        prev.map((album) =>
          album.id === albumId
            ? { ...album, photos: [...saveData.photos!, ...album.photos] }
            : album
        )
      );
      setFeedback({
        type: "ok",
        text: `成功上传 ${saveData.photos.length} 张图片`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败，请稍后重试" });
    } finally {
      setUploadingAlbumId(null);
      event.target.value = "";
    }
  }

  async function confirmDelete() {
    if (!deleteDialog) return;
    setDeleting(true);
    setFeedback(null);

    try {
      if (deleteDialog.kind === "album") {
        const res = await fetch(`/api/albums/${deleteDialog.albumId}`, {
          method: "DELETE",
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setFeedback({ type: "err", text: data.error || "删除分组失败" });
          setDeleteDialog(null);
          return;
        }
        setAlbums((prev) =>
          prev.filter((item) => item.id !== deleteDialog.albumId)
        );
        if (activeFilter === deleteDialog.albumId) {
          setActiveFilter("all");
        }
        setFeedback({ type: "ok", text: `已删除分组「${deleteDialog.name}」` });
      } else {
        const res = await fetch(`/api/albums/photos/${deleteDialog.photoId}`, {
          method: "DELETE",
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setFeedback({ type: "err", text: data.error || "删除图片失败" });
          setDeleteDialog(null);
          return;
        }
        setAlbums((prev) =>
          prev.map((album) =>
            album.id === deleteDialog.albumId
              ? {
                  ...album,
                  photos: album.photos.filter(
                    (p) => p.id !== deleteDialog.photoId
                  ),
                }
              : album
          )
        );
      }

      setDeleteDialog(null);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
      setDeleteDialog(null);
    } finally {
      setDeleting(false);
    }
  }

  function openLightbox(items: LightboxPhoto[], index: number) {
    setLightboxList(items);
    setLightboxIndex(index);
  }

  const visibleAlbums = albums.filter(
    (album) => activeFilter === "all" || activeFilter === album.id
  );
  const showPostPhotos =
    activeFilter === "all" || activeFilter === "post-photos";
  const totalPhotosCount =
    albums.reduce((sum, a) => sum + a.photos.length, 0) + postPhotos.length;

  return (
    <div className="space-y-5">
      {/* 主人管理栏：全局隐私开关 + 新建相册分组 */}
      {isSelf && (
        <div className="space-y-3 rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#18181B]">
                图集管理与隐私控制
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                可新建分组上传美照、单独隐藏某个分组，或一键对外隐藏全部图集
              </p>
            </div>
            <button
              type="button"
              disabled={togglingGlobal}
              onClick={handleToggleGlobalHide}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                hideGallery
                  ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  : "border-[#E5E9F0] bg-white text-[#52525B] hover:bg-[#F5F7FA]"
              }`}
            >
              {togglingGlobal
                ? "更新中..."
                : hideGallery
                ? "已对外隐藏全部图集（点击恢复公开）"
                : "对外隐藏全部图集"}
            </button>
          </div>

          <form
            onSubmit={handleCreateAlbum}
            className="flex flex-wrap items-center gap-2.5 border-t border-[#E5E9F0] pt-3"
          >
            <input
              type="text"
              maxLength={30}
              value={newAlbumName}
              onChange={(e) => setNewAlbumName(e.target.value)}
              placeholder="输入新分组名称，如：CP30 返图、初音正片..."
              className="min-w-[200px] flex-1 rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB]"
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#52525B]">
              <input
                type="checkbox"
                checked={newAlbumHidden}
                onChange={(e) => setNewAlbumHidden(e.target.checked)}
                className="rounded border-[#CBD5E1] text-[#3B5BDB]"
              />
              <span>仅自己可见</span>
            </label>
            <button
              type="submit"
              disabled={creatingAlbum}
              className="rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
            >
              {creatingAlbum ? "创建中..." : "+ 新建分组"}
            </button>
          </form>

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}

      {/* 分组筛选胶囊 */}
      {(albums.length > 0 || postPhotos.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              activeFilter === "all"
                ? "bg-[#3B5BDB] text-white"
                : "border border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
            }`}
          >
            全部（{totalPhotosCount}）
          </button>

          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => setActiveFilter(album.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                activeFilter === album.id
                  ? "bg-[#3B5BDB] text-white"
                  : "border border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
              }`}
            >
              {album.name}（{album.photos.length}）
              {album.isHidden && " · 隐藏"}
            </button>
          ))}

          {postPhotos.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter("post-photos")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                activeFilter === "post-photos"
                  ? "bg-[#3B5BDB] text-white"
                  : "border border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
              }`}
            >
              帖子返图（{postPhotos.length}）
            </button>
          )}
        </div>
      )}

      {/* 空状态 */}
      {albums.length === 0 && postPhotos.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#71717A]">
          {isSelf
            ? "还没有图集内容。可以在上方新建分组并直接上传图片，或者发帖附带返图。"
            : "该用户还没有公开的图集内容。"}
        </div>
      ) : (
        <div className="space-y-6">
          {/* 自定义相册分组 */}
          {visibleAlbums.map((album) => {
            const albumLightboxItems: LightboxPhoto[] = album.photos.map(
              (p) => ({
                url: p.url,
                label: album.name,
              })
            );

            return (
              <div
                key={album.id}
                className="rounded-xl border border-[#E5E9F0] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {renamingAlbumId === album.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={30}
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="rounded-md border border-[#3B5BDB] px-2.5 py-1 text-xs text-[#18181B] outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingRename}
                          onClick={() => handleSaveRename(album.id)}
                          className="rounded-md bg-[#3B5BDB] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#314DC0]"
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingAlbumId(null)}
                          className="rounded-md border border-[#E5E9F0] px-2.5 py-1 text-xs text-[#52525B] hover:bg-[#F5F7FA]"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-sm font-semibold text-[#18181B]">
                          {album.name}
                        </h3>
                        <span className="text-xs text-[#71717A]">
                          {album.photos.length} 张
                        </span>
                        {album.isHidden && (
                          <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                            仅自己可见
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {isSelf && renamingAlbumId !== album.id && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="cursor-pointer rounded-lg bg-[#EEF2FF] px-2.5 py-1 font-medium text-[#3B5BDB] transition-colors hover:bg-[#E0E7FF]">
                        {uploadingAlbumId === album.id
                          ? "上传中..."
                          : "+ 上传图片"}
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={uploadingAlbumId === album.id}
                          onChange={(e) => handleUploadPhotos(album.id, e)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleToggleAlbumHidden(album)}
                        className="rounded-lg border border-[#E5E9F0] bg-white px-2.5 py-1 text-[#52525B] hover:bg-[#F5F7FA]"
                      >
                        {album.isHidden ? "设为公开" : "隐藏分组"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingAlbumId(album.id);
                          setRenameText(album.name);
                        }}
                        className="rounded-lg border border-[#E5E9F0] bg-white px-2.5 py-1 text-[#52525B] hover:bg-[#F5F7FA]"
                      >
                        重命名
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteDialog({
                            kind: "album",
                            albumId: album.id,
                            name: album.name,
                          })
                        }
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-red-600 hover:bg-red-50"
                      >
                        删除分组
                      </button>
                    </div>
                  )}
                </div>

                {album.photos.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#71717A]">
                    这个分组里还没有图片。
                    {isSelf && "点击右上角「+ 上传图片」即可批量添加。"}
                  </div>
                ) : (
                  <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {album.photos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="group relative aspect-square overflow-hidden rounded-lg border border-[#E5E9F0] bg-[#F5F7FA]"
                      >
                        <button
                          type="button"
                          onClick={() => openLightbox(albumLightboxItems, idx)}
                          className="block h-full w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.url}
                            alt={album.name}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                          />
                        </button>
                        {isSelf && (
                          <button
                            type="button"
                            title="删除这张图片"
                            onClick={() =>
                              setDeleteDialog({
                                kind: "photo",
                                albumId: album.id,
                                photoId: photo.id,
                              })
                            }
                            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white opacity-0 transition-opacity hover:bg-red-600 group-hover:opacity-100"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* 只读「帖子返图」分组 */}
          {showPostPhotos && postPhotos.length > 0 && (
            <div className="rounded-xl border border-[#E5E9F0] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#18181B]">
                    帖子返图
                  </h3>
                  <span className="text-xs text-[#71717A]">
                    {postPhotos.length} 张
                  </span>
                </div>
                <span className="text-[11px] text-[#71717A]">
                  自动汇总自已发布的帖子
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {postPhotos.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      openLightbox(
                        postPhotos.map((p) => ({
                          url: p.url,
                          label: p.postTitle,
                          postId: p.postId,
                        })),
                        idx
                      )
                    }
                    className="group relative aspect-square overflow-hidden rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.postTitle}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-6 opacity-0 transition-opacity group-hover:opacity-100">
                      <p className="truncate text-[11px] font-medium text-white">
                        {item.postTitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 大图灯箱 */}
      {lightboxIndex !== null && lightboxList[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative flex max-h-[85vh] max-w-5xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxList[lightboxIndex].url}
              alt={lightboxList[lightboxIndex].label}
              className="max-h-[78vh] max-w-full rounded-lg object-contain"
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-white/90">
              <span>
                {lightboxList[lightboxIndex].label}（{lightboxIndex + 1} /{" "}
                {lightboxList.length}）
              </span>
              {lightboxList[lightboxIndex].postId && (
                <Link
                  href={`/posts/${lightboxList[lightboxIndex].postId}`}
                  className="rounded-md bg-white/15 px-2.5 py-1 font-medium text-white hover:bg-white/25"
                >
                  查看原帖 →
                </Link>
              )}
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="rounded-md bg-white/15 px-2.5 py-1 hover:bg-white/25"
              >
                关闭 (ESC)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认弹窗 */}
      <ConfirmDialog
        open={deleteDialog !== null}
        title={deleteDialog?.kind === "album" ? "删除相册分组" : "删除图片"}
        description={
          deleteDialog?.kind === "album"
            ? `确定要删除分组「${deleteDialog.name}」吗？该分组内的所有图片记录都会被一并清除，无法恢复。`
            : "确定要从相册中删除这张图片吗？删除后无法恢复。"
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
