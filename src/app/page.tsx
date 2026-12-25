import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { UserAvatar } from "@/components/UserAvatar";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAllPluginsWithState } from "@/plugins/registry";
import {
  CATEGORY_MAP,
  FORUM_CATEGORIES,
  isValidCategory,
} from "@/types/forum";

interface HomePageProps {
  searchParams: Promise<{ category?: string; q?: string }>;
}

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const activeCategory =
    params.category && isValidCategory(params.category)
      ? params.category
      : undefined;
  const query = (params.q ?? "").trim();

  const where: {
    status: string;
    category?: string;
    OR?: Array<{ title?: { contains: string }; content?: { contains: string } }>;
  } = {
    status: "PUBLISHED",
  };

  if (activeCategory) {
    where.category = activeCategory;
  }
  if (query) {
    where.OR = [
      { title: { contains: query } },
      { content: { contains: query } },
    ];
  }

  const isAdmin = user?.role === "ADMIN";
  const [posts, plugins] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        author: {
          select: { id: true, username: true, avatarUrl: true },
        },
        images: {
          orderBy: { order: "asc" },
          take: 1,
          select: { url: true },
        },
        _count: {
          select: { images: true, replies: true },
        },
      },
    }),
    isAdmin ? getAllPluginsWithState() : Promise.resolve([]),
  ]);
  const enabledPlugins = plugins.filter((p) => p.enabled);

  return (
    <AppShell user={user} activePath="/" activeCategory={activeCategory}>
      <div className="mx-auto grid max-w-[1140px] gap-6 xl:grid-cols-[1fr_280px]">
        {/* 主内容列 */}
        <section className="space-y-4">
          {/* 顶部版块与搜索条 */}
          <div className="rounded-xl border border-[#E5E9F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold text-[#18181B]">
                  {activeCategory
                    ? CATEGORY_MAP[activeCategory].label
                    : "全部动态"}
                </h1>
                <p className="mt-1 text-xs text-[#71717A]">
                  {activeCategory
                    ? CATEGORY_MAP[activeCategory].description
                    : `共 ${posts.length} 篇帖子 · 专注同好交流与美照分享，无交易功能`}
                </p>
              </div>

              <form
                action="/"
                method="GET"
                className="flex w-full items-center gap-2 sm:w-auto"
              >
                {activeCategory && (
                  <input type="hidden" name="category" value={activeCategory} />
                )}
                <input
                  type="text"
                  name="q"
                  defaultValue={query}
                  placeholder="搜索标题或正文..."
                  className="w-full rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-1.5 text-xs text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:bg-white sm:w-52"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#F5F7FA]"
                >
                  搜索
                </button>
              </form>
            </div>

            {/* 版块筛选胶囊 */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={query ? `/?q=${encodeURIComponent(query)}` : "/"}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  !activeCategory
                    ? "bg-[#3B5BDB] text-white"
                    : "border border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
                }`}
              >
                全部
              </Link>
              {FORUM_CATEGORIES.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/?category=${cat.id}${
                    query ? `&q=${encodeURIComponent(query)}` : ""
                  }`}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    activeCategory === cat.id
                      ? "bg-[#3B5BDB] text-white"
                      : "border border-[#E5E9F0] bg-white text-[#52525B] hover:border-[#CBD5E1]"
                  }`}
                >
                  {cat.label}
                </Link>
              ))}
            </div>
          </div>

          {/* 帖子卡片列表 */}
          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <p className="text-sm font-medium text-[#18181B]">
                {query ? "没有找到匹配的帖子" : "这里还没有帖子"}
              </p>
              <p className="mt-1.5 text-xs text-[#71717A]">
                {user
                  ? "去发第一篇美照返图或日常闲聊吧。"
                  : "登录或注册后即可发布帖子和上传美照。"}
              </p>
              <div className="mt-4">
                <Link
                  href={
                    user
                      ? activeCategory
                        ? `/posts/new?category=${activeCategory}`
                        : "/posts/new"
                      : "/register"
                  }
                  className="inline-flex rounded-lg bg-[#3B5BDB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#314DC0]"
                >
                  {user ? "+ 发布第一篇帖子" : "注册后发帖"}
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {posts.map((post) => {
                const coverUrl = post.images[0]?.url;
                const categoryMeta = isValidCategory(post.category)
                  ? CATEGORY_MAP[post.category]
                  : null;
                return (
                  <Link
                    key={post.id}
                    href={`/posts/${post.id}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E9F0] bg-white transition-colors hover:border-[#CBD5E1]"
                  >
                    {coverUrl && (
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F5F7FA]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={coverUrl}
                          alt={post.title}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        {post._count.images > 1 && (
                          <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
                            {post._count.images} 图
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center gap-2">
                        {categoryMeta && (
                          <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                            {categoryMeta.label}
                          </span>
                        )}
                        <span className="text-[11px] text-[#71717A]">
                          {formatShortDate(post.createdAt)}
                        </span>
                      </div>

                      <h2 className="mt-2 line-clamp-2 text-[15px] font-semibold leading-snug text-[#18181B] group-hover:text-[#3B5BDB]">
                        {post.title}
                      </h2>

                      {post.content && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                          {post.content}
                        </p>
                      )}

                      <div className="mt-auto flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-[11px] text-[#71717A]">
                        <span className="flex items-center gap-1.5">
                          <UserAvatar
                            username={post.author.username}
                            avatarUrl={post.author.avatarUrl}
                            size="xs"
                          />
                          <span className="font-medium text-[#52525B]">
                            {post.author.username}
                          </span>
                        </span>
                        <span>{post._count.replies} 回复</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* 右侧轻量信息栏 */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-[#E5E9F0] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#18181B]">社区版块</h2>
            <ul className="mt-3 space-y-2">
              {FORUM_CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/?category=${cat.id}`}
                    className="block rounded-lg border border-transparent p-2 transition-colors hover:border-[#E5E9F0] hover:bg-[#F5F7FA]"
                  >
                    <p className="text-xs font-medium text-[#18181B]">
                      {cat.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      {cat.description}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {isAdmin && (
            <div className="rounded-xl border border-[#E5E9F0] bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#18181B]">社区扩展插件</h2>
                <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                  {enabledPlugins.length} / {plugins.length} 运行中
                </span>
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {plugins.map((plugin) => (
                  <li
                    key={plugin.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-[#52525B]">{plugin.name}</span>
                    <span
                      className={`text-[10px] font-medium ${
                        plugin.enabled ? "text-emerald-600" : "text-[#94A3B8]"
                      }`}
                    >
                      {plugin.enabled ? "已启用" : "已停用"}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/admin/plugins"
                className="mt-3 inline-flex rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#3B5BDB] transition-colors hover:bg-[#EEF2FF]"
              >
                前往插件管理 →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
