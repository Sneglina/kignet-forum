"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UserAvatar } from "@/components/UserAvatar";
import {
  IDENTITY_MAP,
  isValidIdentity,
  parseCharacterTags,
} from "@/types/forum";

export interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: string;
  bio: string | null;
  avatarUrl: string | null;
  city: string | null;
  identityTag: string | null;
  characterTags: string | null;
  hideReplies: boolean;
  hideGallery: boolean;
  allowMessages: boolean;
  createdAt: string;
  postCount: number;
  replyCount: number;
  albumCount: number;
  bookmarkCount: number;
}

interface AdminUsersClientProps {
  initialUsers: AdminUserRow[];
  currentUserId: string;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function AdminUsersClient({
  initialUsers,
  currentUserId,
}: AdminUsersClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const [pendingRoleAction, setPendingRoleAction] = useState<{
    user: AdminUserRow;
    nextRole: "ADMIN" | "USER";
  } | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [pendingPwdReset, setPendingPwdReset] = useState<{
    user: AdminUserRow;
    newPassword: string;
  } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, search]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  function openUserDetail(userId: string) {
    setSelectedUserId(userId);
    setNewPassword("");
    setFeedback(null);
  }

  function closeUserDetail() {
    setSelectedUserId(null);
    setNewPassword("");
  }

  async function confirmRoleChange() {
    if (!pendingRoleAction) return;
    setRoleSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/users/${pendingRoleAction.user.id}/role`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: pendingRoleAction.nextRole }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        user?: { id: string; role: string };
        error?: string;
      };

      if (!res.ok || !data.user) {
        setFeedback({ type: "err", text: data.error || "角色调整失败" });
        setPendingRoleAction(null);
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === pendingRoleAction.user.id
            ? { ...u, role: data.user!.role }
            : u
        )
      );
      setFeedback({
        type: "ok",
        text: `已将 ${pendingRoleAction.user.username} 调整为${
          pendingRoleAction.nextRole === "ADMIN" ? "管理员" : "普通成员"
        }`,
      });
      setPendingRoleAction(null);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
      setPendingRoleAction(null);
    } finally {
      setRoleSaving(false);
    }
  }

  function requestPasswordReset() {
    if (!selectedUser) return;
    setFeedback(null);
    if (newPassword.length < 6 || newPassword.length > 64) {
      setFeedback({ type: "err", text: "新密码长度需在 6 到 64 位之间" });
      return;
    }
    setPendingPwdReset({ user: selectedUser, newPassword });
  }

  async function confirmPasswordReset() {
    if (!pendingPwdReset) return;
    setPwdSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/users/${pendingPwdReset.user.id}/password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword: pendingPwdReset.newPassword }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setFeedback({ type: "err", text: data.error || "重置密码失败" });
        setPendingPwdReset(null);
        return;
      }

      setNewPassword("");
      setFeedback({
        type: "ok",
        text: `已重置「${pendingPwdReset.user.username}」的登录密码`,
      });
      setPendingPwdReset(null);
    } catch {
      setFeedback({ type: "err", text: "网络请求失败" });
      setPendingPwdReset(null);
    } finally {
      setPwdSaving(false);
    }
  }

  const selectedIdentityLabel =
    selectedUser?.identityTag && isValidIdentity(selectedUser.identityTag)
      ? IDENTITY_MAP[selectedUser.identityTag].label
      : "未设置";
  const selectedCharacters = selectedUser
    ? parseCharacterTags(selectedUser.characterTags)
    : [];

  return (
    <div className="space-y-4">
      {/* 顶部搜索与计数 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#71717A]">
          共 {users.length} 位注册成员
          {search.trim() ? `，当前匹配 ${filteredUsers.length} 位` : ""}
        </p>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="按用户名或邮箱筛选..."
          className="w-full max-w-xs rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB]"
        />
      </div>

      {feedback && !selectedUser && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 成员列表 */}
      <div className="overflow-hidden rounded-xl border border-[#E5E9F0] bg-white">
        {filteredUsers.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[#71717A]">
            没有找到匹配的成员。
          </div>
        ) : (
          <ul className="divide-y divide-[#F1F5F9]">
            {filteredUsers.map((u) => {
              const isAdmin = u.role === "ADMIN";
              const isSelf = u.id === currentUserId;
              return (
                <li
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFBFD]"
                >
                  <button
                    type="button"
                    onClick={() => openUserDetail(u.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <UserAvatar
                      username={u.username}
                      avatarUrl={u.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#18181B]">
                          {u.username}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            isAdmin
                              ? "bg-[#EEF2FF] text-[#3B5BDB]"
                              : "bg-[#F1F5F9] text-[#64748B]"
                          }`}
                        >
                          {isAdmin ? "管理员" : "普通成员"}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] text-[#71717A]">
                            （当前账号）
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                        {u.email} · 加入于 {formatDate(u.createdAt)} ·{" "}
                        {u.postCount} 帖 · {u.replyCount} 回复
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openUserDetail(u.id)}
                    className="shrink-0 rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#3B5BDB]/40 hover:text-[#3B5BDB]"
                  >
                    管理
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 用户详情与管理弹窗 */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[1px]"
          onClick={closeUserDetail}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E5E9F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E9F0] px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  username={selectedUser.username}
                  avatarUrl={selectedUser.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-[#18181B]">
                      {selectedUser.username}
                    </h2>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        selectedUser.role === "ADMIN"
                          ? "bg-[#EEF2FF] text-[#3B5BDB]"
                          : "bg-[#F1F5F9] text-[#64748B]"
                      }`}
                    >
                      {selectedUser.role === "ADMIN" ? "管理员" : "普通成员"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-[#71717A]">
                    {selectedUser.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/users/${selectedUser.id}`}
                  className="rounded-lg border border-[#E5E9F0] px-2.5 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                >
                  查看主页
                </Link>
                <button
                  type="button"
                  onClick={closeUserDetail}
                  aria-label="关闭弹窗"
                  className="rounded-lg px-2 py-1 text-sm text-[#71717A] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* 内容区 */}
            <div className="space-y-5 p-5">
              {feedback && (
                <div
                  className={`rounded-lg border px-3.5 py-2 text-xs ${
                    feedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* 档案信息 */}
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] p-3.5 text-xs">
                <div>
                  <p className="text-[11px] text-[#71717A]">绑定邮箱</p>
                  <p className="mt-0.5 break-all font-medium text-[#18181B]">
                    {selectedUser.email}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#71717A]">注册时间</p>
                  <p className="mt-0.5 font-medium text-[#18181B]">
                    {formatDateTime(selectedUser.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#71717A]">圈层身份</p>
                  <p className="mt-0.5 font-medium text-[#18181B]">
                    {selectedIdentityLabel}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#71717A]">常驻城市</p>
                  <p className="mt-0.5 font-medium text-[#18181B]">
                    {selectedUser.city || "未填写"}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] text-[#71717A]">个性签名</p>
                  <p className="mt-0.5 text-[#27272A]">
                    {selectedUser.bio || "未填写"}
                  </p>
                </div>
                {selectedCharacters.length > 0 && (
                  <div className="col-span-2">
                    <p className="text-[11px] text-[#71717A]">常出 / 娃设</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {selectedCharacters.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[#E5E9F0] bg-white px-2 py-0.5 text-[11px] text-[#334155]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="col-span-2 border-t border-[#E5E9F0] pt-2.5">
                  <p className="text-[11px] text-[#71717A]">内容统计</p>
                  <p className="mt-0.5 font-medium text-[#18181B]">
                    {selectedUser.postCount} 篇帖子 · {selectedUser.replyCount}{" "}
                    条回复 · {selectedUser.albumCount} 个相册 ·{" "}
                    {selectedUser.bookmarkCount} 条收藏
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] text-[#71717A]">隐私设置状态</p>
                  <p className="mt-0.5 text-[#52525B]">
                    回复记录：{selectedUser.hideReplies ? "已隐藏" : "公开"} ·
                    图集：{selectedUser.hideGallery ? "已隐藏" : "公开"} ·
                    站内私信：{selectedUser.allowMessages ? "允许接收" : "已关闭"}
                  </p>
                </div>
              </div>

              {/* 权限管理 */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E9F0] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">
                    账号角色权限
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    {selectedUser.role === "ADMIN"
                      ? "当前拥有管理后台与插件配置权限"
                      : "普通成员可发帖、回复、发私信与管理个人空间"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPendingRoleAction({
                      user: selectedUser,
                      nextRole:
                        selectedUser.role === "ADMIN" ? "USER" : "ADMIN",
                    })
                  }
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedUser.role === "ADMIN"
                      ? "border-[#E5E9F0] bg-white text-[#52525B] hover:bg-[#F5F7FA]"
                      : "border-[#3B5BDB]/30 bg-[#EEF2FF] text-[#3B5BDB] hover:bg-[#E0E7FF]"
                  }`}
                >
                  {selectedUser.role === "ADMIN" ? "降为普通成员" : "设为管理员"}
                </button>
              </div>

              {/* 重置密码 */}
              <div className="space-y-2.5 rounded-lg border border-[#E5E9F0] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">
                    重置登录密码
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    {selectedUser.role === "ADMIN"
                      ? "出于安全限制，管理员账号仅支持本人前往「账号设置」修改密码。"
                      : "直接为该普通成员设定新密码（6–64 位），重置后立即生效。"}
                  </p>
                </div>
                {selectedUser.role !== "ADMIN" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="输入新密码（至少 6 位）"
                      maxLength={64}
                      autoComplete="off"
                      className="min-w-0 flex-1 rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB]"
                    />
                    <button
                      type="button"
                      onClick={requestPasswordReset}
                      disabled={pwdSaving}
                      className="shrink-0 rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#314DC0] disabled:opacity-60"
                    >
                      重置密码
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 权限变更二次确认 */}
      <ConfirmDialog
        open={pendingRoleAction !== null}
        title={
          pendingRoleAction?.nextRole === "ADMIN"
            ? "授予管理员权限"
            : "收回管理员权限"
        }
        description={
          pendingRoleAction?.nextRole === "ADMIN"
            ? `确定要将「${pendingRoleAction.user.username}」设为管理员吗？管理员可以配置插件、管理全站帖子与回复以及调整成员权限。`
            : `确定要将「${pendingRoleAction?.user.username}」降为普通成员吗？若该账号为全站唯一管理员，系统将自动拦截。`
        }
        confirmText="确认调整"
        danger={pendingRoleAction?.nextRole === "USER"}
        loading={roleSaving}
        onConfirm={confirmRoleChange}
        onCancel={() => setPendingRoleAction(null)}
      />

      {/* 重置密码二次确认 */}
      <ConfirmDialog
        open={pendingPwdReset !== null}
        title="确认重置用户密码"
        description={`确定要将「${pendingPwdReset?.user.username}」的登录密码重置为新密码吗？原密码将立即失效。`}
        confirmText="确认重置"
        danger
        loading={pwdSaving}
        onConfirm={confirmPasswordReset}
        onCancel={() => setPendingPwdReset(null)}
      />
    </div>
  );
}
