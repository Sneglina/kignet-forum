import { AdminForbidden, AdminNav } from "@/components/AdminNav";
import { AdminUsersClient } from "@/components/AdminUsersClient";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <AppShell user={user} activePath="/admin/users">
        <AdminForbidden isLoggedIn={user !== null} />
      </AppShell>
    );
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      bio: true,
      avatarUrl: true,
      city: true,
      identityTag: true,
      characterTags: true,
      hideReplies: true,
      hideGallery: true,
      allowMessages: true,
      createdAt: true,
      _count: {
        select: {
          posts: true,
          replies: true,
          albums: true,
          bookmarks: true,
        },
      },
    },
  });

  return (
    <AppShell user={user} activePath="/admin/users">
      <div className="mx-auto max-w-5xl space-y-5">
        <AdminNav activePath="/admin/users" />
        <AdminUsersClient
          currentUserId={user.id}
          initialUsers={users.map((u) => ({
            id: u.id,
            username: u.username,
            email: u.email,
            role: u.role,
            bio: u.bio,
            avatarUrl: u.avatarUrl,
            city: u.city,
            identityTag: u.identityTag,
            characterTags: u.characterTags,
            hideReplies: u.hideReplies,
            hideGallery: u.hideGallery,
            allowMessages: u.allowMessages,
            createdAt: u.createdAt.toISOString(),
            postCount: u._count.posts,
            replyCount: u._count.replies,
            albumCount: u._count.albums,
            bookmarkCount: u._count.bookmarks,
          }))}
        />
      </div>
    </AppShell>
  );
}
