"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";

export interface NotificationItem {
  id: string;
  type: string;
  snippet: string;
  isRead: boolean;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  post: {
    id: string;
    title: string;
  };
}

export interface DmPartner {
  id: string;
  username: string;
  role: string;
  avatarUrl: string | null;
  allowMessages: boolean;
}

export interface DmThreadSummary {
  partner: DmPartner;
  lastMessage: string;
  lastAt: string;
  unreadCount: number;
}

export interface DmMessageItem {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

interface MessagesClientProps {
  currentUserId: string;
  currentUserRole: string;
  initialTab: "notifications" | "dm";
  initialNotifications: NotificationItem[];
  initialThreads: DmThreadSummary[];
  initialActivePartner: DmPartner | null;
  initialMessages: DmMessageItem[];
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function getNotificationActionText(type: string): string {
  if (type === "SUB_REPLY") return "在楼中楼回复了你";
  if (type === "FLOOR_REPLY") return "回复了你的楼层";
  return "回复了你的帖子";
}

export function MessagesClient({
  currentUserId,
  currentUserRole,
  initialTab,
  initialNotifications,
  initialThreads,
  initialActivePartner,
  initialMessages,
}: MessagesClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"notifications" | "dm">(initialTab);

  // 互动通知状态
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [markingAll, setMarkingAll] = useState(false);

  // 私信对话状态
  const [threads, setThreads] = useState<DmThreadSummary[]>(initialThreads);
  const [activePartner, setActivePartner] = useState<DmPartner | null>(
    initialActivePartner
  );
  const [messages, setMessages] = useState<DmMessageItem[]>(initialMessages);
  const [loadingChat, setLoadingChat] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tab === "dm") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, activePartner?.id, tab]);

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadDmTotal = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  async function handleMarkAllRead() {
    if (unreadNotifications === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        router.refresh();
      }
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleOpenNotification(item: NotificationItem) {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      })
        .then(() => router.refresh())
        .catch(() => {});
    }
    router.push(`/posts/${item.post.id}`);
  }

  async function handleSelectPartner(partner: DmPartner) {
    setActivePartner(partner);
    setDmError(null);
    setLoadingChat(true);

    try {
      const res = await fetch(
        `/api/messages?with=${encodeURIComponent(partner.id)}`
      );
      const data = (await res.json().catch(() => ({}))) as {
        partner?: DmPartner;
        messages?: DmMessageItem[];
        error?: string;
      };
      if (!res.ok) {
        setDmError(data.error || "加载对话失败");
        return;
      }
      if (data.partner) setActivePartner(data.partner);
      setMessages(data.messages ?? []);
      setThreads((prev) =>
        prev.map((t) =>
          t.partner.id === partner.id ? { ...t, unreadCount: 0 } : t
        )
      );
      router.refresh();
    } catch {
      setDmError("网络请求失败");
    } finally {
      setLoadingChat(false);
    }
  }

  async function submitMessage() {
    if (!activePartner) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    setDmError(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: activePartner.id,
          content: trimmed,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: DmMessageItem;
        error?: string;
      };

      if (!res.ok || !data.message) {
        setDmError(data.error || "发送失败");
        return;
      }

      const sent = data.message;
      setMessages((prev) => [...prev, sent]);
      setDraft("");

      setThreads((prev) => {
        const exists = prev.some((t) => t.partner.id === activePartner.id);
        const updatedRow: DmThreadSummary = {
          partner: activePartner,
          lastMessage: sent.content,
          lastAt: sent.createdAt,
          unreadCount: 0,
        };
        if (exists) {
          return [
            updatedRow,
            ...prev.filter((t) => t.partner.id !== activePartner.id),
          ];
        }
        return [updatedRow, ...prev];
      });
    } catch {
      setDmError("网络请求失败，请稍后重试");
    } finally {
      setSending(false);
    }
  }

  function handleSendSubmit(event: FormEvent) {
    event.preventDefault();
    void submitMessage();
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  }

  const canMessageActivePartner =
    activePartner !== null &&
    (activePartner.allowMessages || currentUserRole === "ADMIN");

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* 顶部标题与双标签 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9F0] bg-white px-5 py-3.5">
        <div>
          <h1 className="text-base font-semibold text-[#18181B]">消息中心</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            查看帖子与楼中楼互动提醒，或与同好一对一私信交流
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("notifications")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "notifications"
                ? "bg-[#3B5BDB] text-white"
                : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
            }`}
          >
            <span>互动通知</span>
            {unreadNotifications > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  tab === "notifications"
                    ? "bg-white/20 text-white"
                    : "bg-[#EEF2FF] text-[#3B5BDB]"
                }`}
              >
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab("dm")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "dm"
                ? "bg-[#3B5BDB] text-white"
                : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
            }`}
          >
            <span>私信</span>
            {unreadDmTotal > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  tab === "dm"
                    ? "bg-white/20 text-white"
                    : "bg-[#EEF2FF] text-[#3B5BDB]"
                }`}
              >
                {unreadDmTotal}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 标签 1：互动通知 */}
      {tab === "notifications" && (
        <section className="rounded-xl border border-[#E5E9F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E9F0] px-5 py-3">
            <span className="text-xs font-medium text-[#52525B]">
              共 {notifications.length} 条通知
              {unreadNotifications > 0 && ` · ${unreadNotifications} 条未读`}
            </span>
            {unreadNotifications > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-[#3B5BDB] hover:underline disabled:opacity-60"
              >
                {markingAll ? "处理中..." : "全部标为已读"}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#71717A]">
              暂时没有互动通知。有人回复你的帖子或楼中楼时，会第一时间出现在这里。
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {notifications.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className={`flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#F8FAFC] ${
                      !item.isRead ? "bg-[#EEF2FF]/35" : ""
                    }`}
                  >
                    <UserAvatar
                      username={item.actor.username}
                      avatarUrl={item.actor.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <p className="text-[#52525B]">
                          <span className="font-semibold text-[#18181B]">
                            {item.actor.username}
                          </span>{" "}
                          {getNotificationActionText(item.type)}：
                          <span className="font-medium text-[#3B5BDB]">
                            {item.post.title}
                          </span>
                        </p>
                        <span className="shrink-0 text-[11px] text-[#71717A]">
                          {formatTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                        {item.snippet}
                      </p>
                    </div>
                    {!item.isRead && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#3B5BDB]"
                        aria-label="未读"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 标签 2：站内私信 */}
      {tab === "dm" && (
        <section className="grid min-h-[500px] overflow-hidden rounded-xl border border-[#E5E9F0] bg-white md:grid-cols-[260px_1fr]">
          {/* 左侧会话列表 */}
          <aside className="border-b border-[#E5E9F0] md:border-b-0 md:border-r">
            <div className="border-b border-[#F1F5F9] px-4 py-3 text-xs font-semibold text-[#18181B]">
              最近对话
            </div>
            {threads.length === 0 && !activePartner ? (
              <div className="px-4 py-10 text-center text-xs leading-relaxed text-[#71717A]">
                还没有私信记录。访问任意同好的个人主页，点击「发私信」即可开启对话。
              </div>
            ) : (
              <ul className="divide-y divide-[#F1F5F9]">
                {activePartner &&
                  !threads.some((t) => t.partner.id === activePartner.id) && (
                    <li>
                      <button
                        type="button"
                        onClick={() => handleSelectPartner(activePartner)}
                        className="flex w-full items-center gap-2.5 bg-[#EEF2FF]/60 px-4 py-3 text-left"
                      >
                        <UserAvatar
                          username={activePartner.username}
                          avatarUrl={activePartner.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#18181B]">
                            {activePartner.username}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                            新对话
                          </p>
                        </div>
                      </button>
                    </li>
                  )}
                {threads.map((thread) => {
                  const isActive = activePartner?.id === thread.partner.id;
                  return (
                    <li key={thread.partner.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPartner(thread.partner)}
                        className={`flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors ${
                          isActive ? "bg-[#EEF2FF]/60" : "hover:bg-[#F8FAFC]"
                        }`}
                      >
                        <UserAvatar
                          username={thread.partner.username}
                          avatarUrl={thread.partner.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-[#18181B]">
                              {thread.partner.username}
                            </span>
                            <span className="shrink-0 text-[10px] text-[#71717A]">
                              {formatTime(thread.lastAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className="truncate text-[11px] text-[#71717A]">
                              {thread.lastMessage}
                            </p>
                            {thread.unreadCount > 0 && (
                              <span className="shrink-0 rounded-full bg-[#3B5BDB] px-1.5 py-0.5 text-[10px] font-medium text-white">
                                {thread.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* 右侧聊天窗口 */}
          <div className="flex flex-col">
            {activePartner ? (
              <>
                <div className="flex items-center justify-between border-b border-[#F1F5F9] px-5 py-3">
                  <Link
                    href={`/users/${activePartner.id}`}
                    className="flex items-center gap-2 text-xs font-semibold text-[#18181B] hover:text-[#3B5BDB]"
                  >
                    <UserAvatar
                      username={activePartner.username}
                      avatarUrl={activePartner.avatarUrl}
                      size="xs"
                    />
                    <span>{activePartner.username}</span>
                    {activePartner.role === "ADMIN" && (
                      <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                        管理员
                      </span>
                    )}
                  </Link>
                  <Link
                    href={`/users/${activePartner.id}`}
                    className="text-[11px] text-[#71717A] hover:text-[#3B5BDB]"
                  >
                    查看主页 →
                  </Link>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[420px]">
                  {loadingChat ? (
                    <div className="py-12 text-center text-xs text-[#71717A]">
                      加载对话中...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#71717A]">
                      还没有聊天记录，发第一条消息打个招呼吧。
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[78%] whitespace-pre-wrap rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                              isMine
                                ? "bg-[#3B5BDB] text-white"
                                : "bg-[#F5F7FA] text-[#18181B]"
                            }`}
                          >
                            {msg.content}
                          </div>
                          <span className="mt-1 px-1 text-[10px] text-[#94A3B8]">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="border-t border-[#E5E9F0] p-4">
                  {!canMessageActivePartner ? (
                    <div className="rounded-lg bg-[#F5F7FA] px-4 py-2.5 text-center text-xs text-[#71717A]">
                      对方已在隐私设置中关闭站内私信接收。
                    </div>
                  ) : (
                    <form onSubmit={handleSendSubmit} className="space-y-2">
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={handleTextareaKeyDown}
                        placeholder={`给 ${activePartner.username} 发私信……（Enter 发送，Shift+Enter 换行）`}
                        className="w-full resize-none rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-2 text-xs text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:bg-white"
                      />
                      {dmError && (
                        <p className="text-xs text-red-600">{dmError}</p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={sending || draft.trim().length === 0}
                          className="rounded-lg bg-[#3B5BDB] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
                        >
                          {sending ? "发送中..." : "发送"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-center text-xs text-[#71717A]">
                从左侧选择一位同好查看对话，或在任意成员主页点击「发私信」发起聊天。
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
