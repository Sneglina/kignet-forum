"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UserAvatar } from "@/components/UserAvatar";
import {
  KIG_IDENTITIES,
  PROFILE_COVER_THEMES,
  type CoverThemeId,
  isValidCoverTheme,
} from "@/types/forum";

interface SettingsClientProps {
  initialUser: {
    id: string;
    username: string;
    email: string;
    role: string;
    bio: string | null;
    avatarUrl: string | null;
    coverTheme: string;
    coverImageUrl: string | null;
    identityTag: string | null;
    characterTags: string | null;
    city: string | null;
    hideReplies: boolean;
    hideGallery: boolean;
    allowMessages: boolean;
  };
}

export function SettingsClient({ initialUser }: SettingsClientProps) {
  const router = useRouter();

  // 基础资料与名片
  const [username, setUsername] = useState(initialUser.username);
  const [bio, setBio] = useState(initialUser.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string>(initialUser.avatarUrl ?? "");
  const [coverTheme, setCoverTheme] = useState<CoverThemeId>(
    isValidCoverTheme(initialUser.coverTheme) ? initialUser.coverTheme : "mist"
  );
  const [coverImageUrl, setCoverImageUrl] = useState<string>(
    initialUser.coverImageUrl ?? ""
  );
  const [identityTag, setIdentityTag] = useState<string>(
    initialUser.identityTag ?? ""
  );
  const [characterTags, setCharacterTags] = useState<string>(
    initialUser.characterTags ?? ""
  );
  const [city, setCity] = useState<string>(initialUser.city ?? "");
  const [hideReplies, setHideReplies] = useState<boolean>(
    initialUser.hideReplies
  );
  const [hideGallery, setHideGallery] = useState<boolean>(
    initialUser.hideGallery
  );
  const [allowMessages, setAllowMessages] = useState<boolean>(
    initialUser.allowMessages
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // 修改邮箱
  const [currentEmail, setCurrentEmail] = useState(initialUser.email);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // 修改密码
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // 注销账号
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);

  async function uploadSingleImage(file: File): Promise<string | null> {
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
      setProfileMsg({ type: "err", text: data.error || "图片上传失败" });
      return null;
    }
    return data.urls[0];
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setProfileMsg(null);
    try {
      const url = await uploadSingleImage(file);
      if (url) {
        setAvatarUrl(url);
        setProfileMsg({ type: "ok", text: "头像已上传，点击「保存资料」生效" });
      }
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function handleCoverUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingCover(true);
    setProfileMsg(null);
    try {
      const url = await uploadSingleImage(file);
      if (url) {
        setCoverImageUrl(url);
        setProfileMsg({
          type: "ok",
          text: "自定义封面已上传，点击「保存资料」生效",
        });
      }
    } finally {
      setUploadingCover(false);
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
        body: JSON.stringify({
          username,
          bio,
          avatarUrl,
          coverTheme,
          coverImageUrl,
          identityTag,
          characterTags,
          city,
          hideReplies,
          hideGallery,
          allowMessages,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setProfileMsg({ type: "err", text: data.error || "保存失败" });
        return;
      }
      setProfileMsg({ type: "ok", text: "个人资料与主页设置已保存" });
      router.refresh();
    } catch {
      setProfileMsg({ type: "err", text: "网络请求失败" });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    setEmailSaving(true);
    setEmailMsg(null);

    try {
      const res = await fetch("/api/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newEmail,
          currentPassword: emailPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        email?: string;
        error?: string;
      };
      if (!res.ok) {
        setEmailMsg({ type: "err", text: data.error || "修改邮箱失败" });
        return;
      }
      setCurrentEmail(data.email ?? newEmail);
      setNewEmail("");
      setEmailPassword("");
      setEmailMsg({ type: "ok", text: "绑定邮箱已更新" });
      router.refresh();
    } catch {
      setEmailMsg({ type: "err", text: "网络请求失败" });
    } finally {
      setEmailSaving(false);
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

  function handleDeleteAccountSubmit(event: FormEvent) {
    event.preventDefault();
    setDeleteMsg(null);
    if (!deletePassword) {
      setDeleteMsg("请先输入当前密码");
      return;
    }
    setDeleteConfirmOpen(true);
  }

  async function confirmDeleteAccount() {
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
        setDeleteConfirmOpen(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setDeleteMsg("网络请求失败");
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-[#18181B]">账号设置</h1>
        <p className="mt-0.5 text-xs text-[#71717A]">
          当前绑定邮箱：{currentEmail}
        </p>
      </div>

      {/* 个人资料、Kig 名片、封面与隐私 */}
      <form
        onSubmit={handleProfileSubmit}
        autoComplete="off"
        className="space-y-5 rounded-xl border border-[#E5E9F0] bg-white p-6"
      >
        <h2 className="border-b border-[#E5E9F0] pb-3 text-sm font-semibold text-[#18181B]">
          个人资料、Kig 名片与隐私
        </h2>

        {/* 头像 */}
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

        {/* 昵称与常驻城市 */}
        <div className="grid gap-4 sm:grid-cols-2">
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
              htmlFor="set-city"
              className="mb-1.5 block text-sm font-medium text-[#18181B]"
            >
              常驻城市（选填）
            </label>
            <input
              id="set-city"
              type="text"
              maxLength={30}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="如：上海、成都、杭州"
              className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
            />
          </div>
        </div>

        {/* 圈层身份定位 */}
        <div>
          <label className="mb-2 block text-sm font-medium text-[#18181B]">
            圈层身份（选填）
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIdentityTag("")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                identityTag === ""
                  ? "border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB]"
                  : "border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
              }`}
            >
              暂不显示
            </button>
            {KIG_IDENTITIES.map((item) => {
              const active = identityTag === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIdentityTag(item.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB]"
                      : "border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 常出角色 / 娃设标签 */}
        <div>
          <label
            htmlFor="set-characters"
            className="mb-1.5 block text-sm font-medium text-[#18181B]"
          >
            常出角色 / 娃设标签（选填，最多 5 个）
          </label>
          <input
            id="set-characters"
            type="text"
            maxLength={120}
            value={characterTags}
            onChange={(e) => setCharacterTags(e.target.value)}
            placeholder="用逗号或空格分隔，如：初音未来, 蕾姆, 原创OC"
            className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
          />
        </div>

        {/* 个性签名 */}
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
            placeholder="一句话介绍一下自己……（最多 160 字）"
            className="w-full resize-none rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
          />
        </div>

        {/* 主页封面（支持自定义上传或 4 套预设主题） */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-medium text-[#18181B]">
              个人主页封面
            </label>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer rounded-lg border border-[#E5E9F0] bg-white px-3 py-1 text-xs font-medium text-[#18181B] hover:bg-[#F5F7FA]">
                {uploadingCover ? "上传中..." : "上传自定义封面图"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploadingCover}
                  onChange={handleCoverUpload}
                  className="sr-only"
                />
              </label>
              {coverImageUrl && (
                <button
                  type="button"
                  onClick={() => setCoverImageUrl("")}
                  className="rounded-lg border border-[#E5E9F0] bg-white px-2.5 py-1 text-xs text-[#71717A] hover:text-red-600"
                >
                  恢复预设渐变
                </button>
              )}
            </div>
          </div>

          {coverImageUrl && (
            <div className="overflow-hidden rounded-lg border border-[#E5E9F0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverImageUrl}
                alt="当前自定义封面预览"
                className="h-28 w-full object-cover"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PROFILE_COVER_THEMES.map((theme) => {
              const active = !coverImageUrl && coverTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setCoverTheme(theme.id);
                    setCoverImageUrl("");
                  }}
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

        {/* 隐私开关 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-4 py-3">
            <div>
              <p className="text-xs font-medium text-[#18181B]">
                对外隐藏我的回复记录
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                开启后，其他用户访问你的个人主页时无法查看你的回帖列表（你自己仍可查看）
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideReplies}
              onClick={() => setHideReplies((prev) => !prev)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                hideReplies ? "bg-[#3B5BDB]" : "bg-[#CBD5E1]"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  hideReplies ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-4 py-3">
            <div>
              <p className="text-xs font-medium text-[#18181B]">
                对外隐藏我的全部图集
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                开启后，其他用户访问你的个人主页「图集」时无法查看任何相册分组与返图（你自己仍可管理）
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideGallery}
              onClick={() => setHideGallery((prev) => !prev)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                hideGallery ? "bg-[#3B5BDB]" : "bg-[#CBD5E1]"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  hideGallery ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-4 py-3">
            <div>
              <p className="text-xs font-medium text-[#18181B]">
                允许接收站内私信
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                关闭后，其他普通成员将无法向你发起新的站内私信（已有历史对话仍可查看）
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowMessages}
              onClick={() => setAllowMessages((prev) => !prev)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                allowMessages ? "bg-[#3B5BDB]" : "bg-[#CBD5E1]"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  allowMessages ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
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
            disabled={profileSaving || uploadingAvatar || uploadingCover}
            className="rounded-lg bg-[#3B5BDB] px-4 py-2 text-sm font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
          >
            {profileSaving ? "保存中..." : "保存资料"}
          </button>
        </div>
      </form>

      {/* 修改绑定邮箱 */}
      <form
        onSubmit={handleEmailSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-[#E5E9F0] bg-white p-6"
      >
        <h2 className="border-b border-[#E5E9F0] pb-3 text-sm font-semibold text-[#18181B]">
          修改绑定邮箱
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="email-new"
              className="mb-1.5 block text-xs font-medium text-[#52525B]"
            >
              新邮箱地址
            </label>
            <input
              id="email-new"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="newname@example.com"
              className="w-full rounded-lg border border-[#E5E9F0] px-3 py-2 text-sm outline-none focus:border-[#3B5BDB]"
            />
          </div>
          <div>
            <label
              htmlFor="email-pwd"
              className="mb-1.5 block text-xs font-medium text-[#52525B]"
            >
              当前密码（身份验证）
            </label>
            <input
              id="email-pwd"
              type="password"
              required
              value={emailPassword}
              onChange={(e) => setEmailPassword(e.target.value)}
              placeholder="输入当前密码"
              className="w-full rounded-lg border border-[#E5E9F0] px-3 py-2 text-sm outline-none focus:border-[#3B5BDB]"
            />
          </div>
        </div>

        {emailMsg && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              emailMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {emailMsg.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={emailSaving}
            className="rounded-lg border border-[#E5E9F0] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F5F7FA] disabled:opacity-60"
          >
            {emailSaving ? "更新中..." : "更新邮箱"}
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
        onSubmit={handleDeleteAccountSubmit}
        autoComplete="off"
        className="space-y-4 rounded-xl border border-red-200 bg-white p-6"
      >
        <h2 className="border-b border-red-100 pb-3 text-sm font-semibold text-red-700">
          注销账号（不可恢复）
        </h2>
        <p className="text-xs leading-relaxed text-[#52525B]">
          注销后，你的账号、已发布帖子、草稿箱、图集、收藏和回复将被永久清除。
          {initialUser.role === "ADMIN" &&
            "（安全保护：若当前账号是全站唯一管理员，系统将拦截注销，需先指定其他管理员。）"}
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

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="永久注销账号"
        description="确定要永久注销你的账号吗？你的帖子、草稿、图集和回复都会被清除且无法恢复。"
        confirmText="确认永久注销"
        danger
        loading={deleting}
        onConfirm={confirmDeleteAccount}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>
  );
}
