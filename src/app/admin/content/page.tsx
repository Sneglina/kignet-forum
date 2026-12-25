import { AdminContentClient } from "@/components/AdminContentClient";
import { AdminForbidden, AdminNav } from "@/components/AdminNav";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminContentPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <AppShell user={user} activePath="/admin/content">
        <AdminForbidden isLoggedIn={user !== null} />
      </AppShell>
    );
  }

  const [posts, replies] = await Promise.all([
    prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: { select: { id: true, username: true } },
        _count: { select: { replies: true, images: true } },
      },
    }),
    prisma.reply.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: { select: { id: true, username: true } },
        post: { select: { id: true, title: true } },
      },
    }),
  ]);

  return (
    <AppShell user={user} activePath="/admin/content">
      <div className="mx-auto max-w-5xl space-y-5">
        <AdminNav activePath="/admin/content" />
        <AdminContentClient
          initialPosts={posts.map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            status: p.status,
            createdAt: p.createdAt.toISOString(),
            author: p.author,
            replyCount: p._count.replies,
            imageCount: p._count.images,
          }))}
          initialReplies={replies.map((r) => ({
            id: r.id,
            content: r.content,
            floorNumber: r.floorNumber,
            createdAt: r.createdAt.toISOString(),
            author: r.author,
            post: r.post,
          }))}
        />
      </div>
    </AppShell>
  );
}
