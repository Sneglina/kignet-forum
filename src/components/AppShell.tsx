import Link from "next/link";
import { FORUM_CATEGORIES } from "@/types/forum";
import type { SafeUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LogoutButton } from "@/components/LogoutButton";
import { UserAvatar } from "@/components/UserAvatar";

interface AppShellProps {
  user: SafeUser | null;
  activePath?: string;
  activeCategory?: string;
  children: React.ReactNode;
}

export async function AppShell({
  user,
  activePath = "/",
  activeCategory,
  children,
}: AppShellProps) {
  let unreadCount = 0;
  if (user) {
    const [unreadNotifs, unreadDms] = await Promise.all([
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
      prisma.directMessage.count({
        where: { receiverId: user.id, isRead: false },
      }),
    ]);
    unreadCount = unreadNotifs + unreadDms;
  }

  const unreadBadge = unreadCount > 99 ? "99+" : String(unreadCount);

  const headerSectionLabel = activeCategory
    ? FORUM_CATEGORIES.find((c) => c.id === activeCategory)?.label ?? "版块"
    : activePath === "/messages"
    ? "消息中心"
    : activePath.startsWith("/admin")
    ? "管理后台"
    : activePath === "/settings"
    ? "账号设置"
    : activePath.startsWith("/users/")
    ? "个人主页"
    : "全部动态";

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#18181B]">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* 左侧固定导航栏 */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-[#E5E9F0] bg-white lg:flex">
          <div className="flex h-16 items-center gap-2.5 border-b border-[#E5E9F0] px-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B5BDB] text-sm font-bold text-white">
                K
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">
                  KigNet
                </span>
                <span className="text-[11px] text-[#71717A]">
                  Kigurumi 社区
                </span>
              </span>
            </Link>
          </div>

          <nav className="flex-1 space-y-6 px-3 py-5">
            <div>
              <p className="mb-2 px-2.5 text-[11px] font-medium tracking-wider text-[#71717A]">
                社区版块
              </p>
              <ul className="space-y-1">
                <li>
                  <Link
                    href="/"
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                      activePath === "/" && !activeCategory
                        ? "bg-[#EEF2FF] font-medium text-[#3B5BDB]"
                        : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                    }`}
                  >
                    <span>全部动态</span>
                  </Link>
                </li>
                {FORUM_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <li key={cat.id}>
                      <Link
                        href={`/?category=${cat.id}`}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          isActive
                            ? "bg-[#EEF2FF] font-medium text-[#3B5BDB]"
                            : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                        }`}
                      >
                        <span>{cat.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            {user && (
              <div className="border-t border-[#F1F5F9] pt-4">
                <ul className="space-y-1">
                  <li>
                    <Link
                      href={`/users/${user.id}`}
                      className={`block rounded-lg px-2.5 py-2 text-sm transition-colors ${
                        activePath === `/users/${user.id}` ||
                        activePath === "/settings"
                          ? "bg-[#EEF2FF] font-medium text-[#3B5BDB]"
                          : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                      }`}
                    >
                      个人主页
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/messages"
                      className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                        activePath === "/messages"
                          ? "bg-[#EEF2FF] font-medium text-[#3B5BDB]"
                          : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                      }`}
                    >
                      <span>消息中心</span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-[#3B5BDB] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                          {unreadBadge}
                        </span>
                      )}
                    </Link>
                  </li>
                  {user.role === "ADMIN" && (
                    <li>
                      <Link
                        href="/admin"
                        className={`block rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          activePath.startsWith("/admin")
                            ? "bg-[#EEF2FF] font-medium text-[#3B5BDB]"
                            : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
                        }`}
                      >
                        管理后台
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </nav>

          {/* 左下角当前用户区域 */}
          <div className="border-t border-[#E5E9F0] p-3">
            {user ? (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F7FA] px-2.5 py-2">
                <Link
                  href={`/users/${user.id}`}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <UserAvatar
                    username={user.username}
                    avatarUrl={user.avatarUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#18181B] hover:text-[#3B5BDB]">
                      {user.username}
                    </p>
                    <p className="truncate text-[11px] text-[#71717A]">
                      {user.role === "ADMIN" ? "管理员" : "社区成员"}
                    </p>
                  </div>
                </Link>
                <LogoutButton />
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  className="flex-1 rounded-lg border border-[#E5E9F0] bg-white py-1.5 text-center text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F7FA]"
                >
                  登录
                </Link>
                <Link
                  href="/register"
                  className="flex-1 rounded-lg bg-[#3B5BDB] py-1.5 text-center text-xs font-medium text-white transition-colors hover:bg-[#314DC0]"
                >
                  注册
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* 右侧主内容区 */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* 顶部栏 */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E9F0] bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 lg:hidden">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#3B5BDB] text-xs font-bold text-white">
                  K
                </span>
                <span className="text-sm font-semibold text-[#18181B]">
                  KigNet
                </span>
              </Link>
              <span className="hidden text-sm font-medium text-[#52525B] lg:inline">
                首页 / {headerSectionLabel}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {user ? (
                <>
                  <Link
                    href={
                      activeCategory
                        ? `/posts/new?category=${activeCategory}`
                        : "/posts/new"
                    }
                    className="rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#314DC0]"
                  >
                    + 发帖
                  </Link>
                  <div className="flex items-center gap-2.5 lg:hidden">
                    <Link
                      href="/messages"
                      className="relative text-xs font-medium text-[#52525B] hover:text-[#3B5BDB]"
                    >
                      消息
                      {unreadCount > 0 && (
                        <span className="ml-1 inline-flex rounded-full bg-[#3B5BDB] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                          {unreadBadge}
                        </span>
                      )}
                    </Link>
                    <Link
                      href={`/users/${user.id}`}
                      className="text-xs font-medium text-[#52525B]"
                    >
                      {user.username}
                    </Link>
                    <LogoutButton />
                  </div>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-[#F5F7FA]"
                  >
                    登录
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#314DC0]"
                  >
                    注册
                  </Link>
                </>
              )}
            </div>
          </header>

          {/* 页面内容 */}
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
