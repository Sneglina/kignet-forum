"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import {
  PROFILE_COVER_THEMES,
  type CoverThemeId,
  isValidCoverTheme,
} from "@/types/forum";

interface SettingsClientProps {
  initialUser: {
    id: string;
    username: string;
    email: string;
    bio: string | null;
    avatarUrl: string | null;
    coverTheme: string;
  };
}

export function SettingsClient({ initialUser }: SettingsClientProps) {
  const router = useRouter();

  // 基础资料
  const [username, setUsername] = useState(initialUser.username);
  const [bio, setBio] = useState(initialUser.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string>(initialUser.avatarUrl ?? "");
  const [coverTheme, setCoverTheme] = useState<CoverThemeId>(
    isValidCoverTheme(initialUser.coverTheme) ? initialUser.coverTheme : "mist"
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // 修改密码
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // 注销账号
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setProfileMsg(null);
    try {
      const formData = new FormData();
      formData.append("files", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        urls?: string[];
        error?: string;
      };
      if (!res.ok || !data.urls?.[0]) {
        setProfileMsg({ type: "err", text: data.error || "头像上传失败" });
        return;
      }
      setAvatarUrl(data.urls[0]);
      setProfileMsg({ type: "ok", text: "头像已上传，点击「保存资料」生效" });
    } catch {
      setProfileMsg({ type: "err", text: "上传失败，请稍后重试" });
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);

    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, bio, avatarUrl, coverTheme }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setProfileMsg({ type: "err", text: data.error || "保存失败" });
        return;
      }
      setProfileMsg({ type: "ok", text: "个人资料已保存" });
      router.refresh();
    } catch {
      setProfileMsg({ type: "err", text: "网络请求失败" });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPwdMsg(null);

    if (newPassword !== confirmPassword) {
      setPwdMsg({ type: "err", text: "两次输入的新密码不一致" });
      return;
    }

    setPwdSaving(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPwdMsg({ type: "err", text: data.error || "修改失败" });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdMsg({ type: "ok", text: "密码已成功修改" });
    } catch {
      setPwdMsg({ type: "err", text: "网络请求失败" });
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleDeleteAccount(event: FormEvent) {
    event.preventDefault();
    setDeleteMsg(null);

    const confirmed = window.confirm(
      "确定要永久注销你的账号吗？你的帖子、草稿、图片记录和回复都会被清除且无法恢复。"
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setDeleteMsg(data.error || "注销失败");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setDeleteMsg("网络请求失败");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-[#18181B]">账号设置</h1>
        <p className="mt-0.5 text-xs text-[#71717A]">
          当前账号邮箱：{initialUser.email}
        </p>
      </div>

      {/* 基础资料 */}
      <form
        onSubmit={handleProfileSubmit}
        autoComplete="off"
        className="space-y-5 rounded-xl border border-[#E5E9F0] bg-white p-6"
      >
        <h2 className="border-b border-[#E5E9F0] pb-3 text-sm font-semibold text-[#18181B]">
          个人资料与主页外观
        </h2>

        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar username={username || "U"} avatarUrl={avatarUrl} size="lg" />
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <label className="cursor-pointer rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F5F7FA]">
                {uploadingAvatar ? "上传中..." : "更换头像"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploadingAvatar}
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl("")}
                  className="rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs text-[#71717A] hover:text-red-600"
                >
                  移除头像
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#71717A]">
              支持 JPG / PNG / WebP / GIF，大小不超过 5MB
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="set-username"
            className="mb-1.5 block text-sm font-medium text-[#18181B]"
          >
            昵称
          </label>
          <input
            id="set-username"
            type="text"
            required
            minLength={2}
            maxLength={20}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
          />
        </div>

        <div>
          <label
            htmlFor="set-bio"
            className="mb-1.5 block text-sm font-medium text-[#18181B]"
          >
            个性签名
          </label>
          <textarea
            id="set-bio"
            rows={2}
            maxLength={160}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="一句话介绍一下自己或常出的角色……（最多 160 字）"
            className="w-full resize-none rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-[#18181B]">
            个人主页封面主题
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PROFILE_COVER_THEMES.map((theme) => {
              const active = coverTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setCoverTheme(theme.id)}
                  className={`overflow-hidden rounded-lg border text-left transition-colors ${
                    active
                      ? "border-[#3B5BDB] ring-2 ring-[#3B5BDB]/20"
                      : "border-[#E5E9F0] hover:border-[#CBD5E1]"
                  }`}
                >
                  <div className={`h-10 w-full ${theme.className}`} />
                  <p className="px-2.5 py-1.5 text-[11px] font-medium text-[#18181B]">
                    {theme.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {profileMsg && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              profileMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={profileSaving || uploadingAvatar}
            className="rounded-lg bg-[#3B5BDB] px-4 py-2 text-sm font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
          >
            {profileSaving ? "保存中..." : "保存资料"}
          </button>
        </div>
      </form>

      {/* 修改密码 */}
      <form
        onSubmit={handlePasswordSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-[#E5E9F0] bg-white p-6"
      >
        <h2 className="border-b border-[#E5E9F0] pb-3 text-sm font-semibold text-[#18181B]">
          修改密码
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="pwd-current"
              className="mb-1.5 block text-xs font-medium text-[#52525B]"
            >
              当前密码
            </label>
            <input
              id="pwd-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E5E9F0] px-3 py-2 text-sm outline-none focus:border-[#3B5BDB]"
            />
          </div>
          <div>
            <label
              htmlFor="pwd-new"
              className="mb-1.5 block text-xs font-medium text-[#52525B]"
            >
              新密码（≥ 6 位）
            </label>
            <input
              id="pwd-new"
              type="password"
              required
              minLength={6}
              maxLength={64}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E5E9F0] px-3 py-2 text-sm outline-none focus:border-[#3B5BDB]"
            />
          </div>
          <div>
            <label
              htmlFor="pwd-confirm"
              className="mb-1.5 block text-xs font-medium text-[#52525B]"
            >
              确认新密码
            </label>
            <input
              id="pwd-confirm"
              type="password"
              required
              minLength={6}
              maxLength={64}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E5E9F0] px-3 py-2 text-sm outline-none focus:border-[#3B5BDB]"
            />
          </div>
        </div>

        {pwdMsg && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              pwdMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {pwdMsg.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pwdSaving}
            className="rounded-lg border border-[#E5E9F0] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F5F7FA] disabled:opacity-60"
          >
            {pwdSaving ? "修改中..." : "更新密码"}
          </button>
        </div>
      </form>

      {/* 注销账号 */}
      <form
        onSubmit={handleDeleteAccount}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-red-200 bg-white p-6"
      >
        <h2 className="border-b border-red-100 pb-3 text-sm font-semibold text-red-700">
          注销账号（不可恢复）
        </h2>
        <p className="text-xs leading-relaxed text-[#52525B]">
          注销后，你的账号、已发布帖子、草稿箱和回复将被永久清除。请输入当前密码以确认操作。
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="输入当前密码确认注销"
            className="w-full max-w-xs rounded-lg border border-red-200 px-3 py-2 text-sm outline-none focus:border-red-400"
          />
          <button
            type="submit"
            disabled={deleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? "注销中..." : "永久注销账号"}
          </button>
        </div>

        {deleteMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {deleteMsg}
          </div>
        )}
      </form>
    </div>
  );
}
