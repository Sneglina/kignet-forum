import Link from "next/link";
import { AdminForbidden, AdminNav } from "@/components/AdminNav";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAllPluginsWithState } from "@/plugins/registry";

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <AppShell user={user} activePath="/admin">
        <AdminForbidden isLoggedIn={user !== null} />
      </AppShell>
    );
  }

  const [
    userCount,
    publishedPostCount,
    replyCount,
    albumCount,
    plugins,
    recentPosts,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.post.count({ where: { status: "PUBLISHED" } }),
    prisma.reply.count(),
    prisma.album.count(),
    getAllPluginsWithState(),
    prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { author: { select: { username: true } } },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, username: true, role: true, createdAt: true },
    }),
  ]);

  const enabledPluginCount = plugins.filter((p) => p.enabled).length;

  const stats = [
    { label: "注册成员", value: userCount, href: "/admin/users" },
    { label: "已发布帖子", value: publishedPostCount, href: "/admin/content" },
    { label: "全部回复", value: replyCount, href: "/admin/content" },
    { label: "用户图集分组", value: albumCount, href: "/admin/content" },
    {
      label: "运行中插件",
      value: `${enabledPluginCount} / ${plugins.length}`,
      href: "/admin/plugins",
    },
  ];

  return (
    <AppShell user={user} activePath="/admin">
      <div className="mx-auto max-w-5xl space-y-5">
        <AdminNav activePath="/admin" />

        {/* 核心数据卡片 */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-xl border border-[#E5E9F0] bg-white p-4 transition-colors hover:border-[#CBD5E1]"
            >
              <p className="text-xs text-[#71717A]">{item.label}</p>
              <p className="mt-1.5 text-xl font-semibold text-[#18181B]">
                {item.value}
              </p>
            </Link>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* 最新帖子 */}
          <section className="rounded-xl border border-[#E5E9F0] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-sm font-semibold text-[#18181B]">最新动态</h2>
              <Link
                href="/admin/content"
                className="text-xs font-medium text-[#3B5BDB] hover:underline"
              >
                管理全部 →
              </Link>
            </div>
            {recentPosts.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#71717A]">暂无帖子</p>
            ) : (
              <ul className="divide-y divide-[#F1F5F9]">
                {recentPosts.map((post) => (
                  <li
                    key={post.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <Link
                      href={`/posts/${post.id}`}
                      className="min-w-0 flex-1 truncate font-medium text-[#18181B] hover:text-[#3B5BDB]"
                    >
                      {post.title}
                    </Link>
                    <span className="shrink-0 text-[11px] text-[#71717A]">
                      {post.author.username} · {formatShortDate(post.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 最新成员与插件状态 */}
          <section className="rounded-xl border border-[#E5E9F0] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-sm font-semibold text-[#18181B]">最近加入成员</h2>
              <Link
                href="/admin/users"
                className="text-xs font-medium text-[#3B5BDB] hover:underline"
              >
                权限管理 →
              </Link>
            </div>
            <ul className="divide-y divide-[#F1F5F9]">
              {recentUsers.map((u) => (
                <li
                  key={u.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/users/${u.id}`}
                      className="font-medium text-[#18181B] hover:text-[#3B5BDB]"
                    >
                      {u.username}
                    </Link>
                    {u.role === "ADMIN" && (
                      <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                        管理员
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#71717A]">
                    {formatShortDate(u.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
