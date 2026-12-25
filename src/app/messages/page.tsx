import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import {
  MessagesClient,
  type DmPartner,
  type DmThreadSummary,
} from "@/components/MessagesClient";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface MessagesPageProps {
  searchParams: Promise<{ tab?: string; to?: string }>;
}

export default async function MessagesPage({
  searchParams,
}: MessagesPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const query = await searchParams;
  const targetUserId = (query.to ?? "").trim();
  const initialTab: "notifications" | "dm" =
    query.tab === "dm" || targetUserId ? "dm" : "notifications";

  const [notifications, allDms, requestedPartner] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        actor: {
          select: { id: true, username: true, avatarUrl: true },
        },
        post: {
          select: { id: true, title: true },
        },
      },
    }),
    prisma.directMessage.findMany({
      where: {
        OR: [{ senderId: user.id }, { receiverId: user.id }],
      },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            role: true,
            avatarUrl: true,
            allowMessages: true,
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            role: true,
            avatarUrl: true,
            allowMessages: true,
          },
        },
      },
    }),
    targetUserId && targetUserId !== user.id
      ? prisma.user.findUnique({
          where: { id: targetUserId },
          select: {
            id: true,
            username: true,
            role: true,
            avatarUrl: true,
            allowMessages: true,
          },
        })
      : Promise.resolve(null),
  ]);

  // 按对话对象聚合成会话列表
  const threadMap = new Map<string, DmThreadSummary>();
  for (const dm of allDms) {
    const partner = dm.senderId === user.id ? dm.receiver : dm.sender;
    const existing = threadMap.get(partner.id);
    const isUnreadFromPartner = dm.receiverId === user.id && !dm.isRead;

    if (!existing) {
      threadMap.set(partner.id, {
        partner,
        lastMessage: dm.content,
        lastAt: dm.createdAt.toISOString(),
        unreadCount: isUnreadFromPartner ? 1 : 0,
      });
    } else if (isUnreadFromPartner) {
      existing.unreadCount += 1;
    }
  }

  const threads = Array.from(threadMap.values());
  const activePartner: DmPartner | null =
    requestedPartner ?? threads[0]?.partner ?? null;

  let activeMessages: Array<{
    id: string;
    senderId: string;
    receiverId: string;
    content: string;
    isRead: boolean;
    createdAt: string;
  }> = [];

  if (initialTab === "dm" && activePartner) {
    // 首次直接打开该会话时将对方发来的未读私信标记已读
    await prisma.directMessage.updateMany({
      where: {
        senderId: activePartner.id,
        receiverId: user.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    const rows = await prisma.directMessage.findMany({
      where: {
        OR: [
          { senderId: user.id, receiverId: activePartner.id },
          { senderId: activePartner.id, receiverId: user.id },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });

    activeMessages = rows.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      receiverId: m.receiverId,
      content: m.content,
      isRead: m.isRead,
      createdAt: m.createdAt.toISOString(),
    }));

    const activeThread = threads.find((t) => t.partner.id === activePartner.id);
    if (activeThread) {
      activeThread.unreadCount = 0;
    }
  }

  return (
    <AppShell user={user} activePath="/messages">
      <MessagesClient
        currentUserId={user.id}
        currentUserRole={user.role}
        initialTab={initialTab}
        initialNotifications={notifications.map((n) => ({
          id: n.id,
          type: n.type,
          snippet: n.snippet,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
          actor: n.actor,
          post: n.post,
        }))}
        initialThreads={threads}
        initialActivePartner={activePartner}
        initialMessages={activeMessages}
      />
    </AppShell>
  );
}
