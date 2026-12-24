import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { FORUM_CATEGORIES, isValidCategory } from "@/types/forum";

interface HomePageProps {
  searchParams: Promise<{ category?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const activeCategory =
    params.category && isValidCategory(params.category)
      ? params.category
      : undefined;

  return (
    <AppShell user={user} activePath="/" activeCategory={activeCategory}>
      <div className="mx-auto grid max-w-[1140px] gap-6 xl:grid-cols-[1fr_280px]">
        {/* 主内容列 */}
        <section className="space-y-4">
          <div className="rounded-xl border border-[#E5E9F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold text-[#18181B]">
                  {activeCategory
                    ? FORUM_CATEGORIES.find((c) => c.id === activeCategory)?.label
                    : "全部动态"}
                </h1>
                <p className="mt-1 text-sm text-[#71717A]">
                  {activeCategory
                    ? FORUM_CATEGORIES.find((c) => c.id === activeCategory)?.description
                    : "Kigurumi 影像分享与日常轻松交流社区（专注同好互动，无交易功能）"}
                </p>
              </div>
              {user ? (
                <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-medium text-[#3B5BDB]">
                  已登录：{user.username}
                </span>
              ) : (
                <Link
                  href="/register"
                  className="rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#CBD5E1]"
                >
                  注册后即可发帖与回复
                </Link>
              )}
            </div>

            {/* 移动端版块切换 */}
            <div className="mt-4 flex flex-wrap gap-2 lg:hidden">
              <Link
                href="/"
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  !activeCategory
                    ? "bg-[#3B5BDB] text-white"
                    : "border border-[#E5E9F0] bg-white text-[#52525B]"
                }`}
              >
                全部
              </Link>
              {FORUM_CATEGORIES.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/?category=${cat.id}`}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    activeCategory === cat.id
                      ? "bg-[#3B5BDB] text-white"
                      : "border border-[#E5E9F0] bg-white text-[#52525B]"
                  }`}
                >
                  {cat.label}
                </Link>
              ))}
            </div>
          </div>

          {/* 阶段 4 帖子列表占位说明 */}
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
            <p className="text-sm font-medium text-[#18181B]">
              账号与导航框架已就绪，还没有帖子数据
            </p>
            <p className="mt-1.5 text-xs text-[#71717A]">
              下一阶段（阶段 4）将接入美照上传、普通发帖、帖子列表与详情页。
            </p>
          </div>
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

          <div className="rounded-xl border border-[#E5E9F0] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#18181B]">插件扩展中心</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
              预留了返图水印与版权声明、社区友善度守卫、帖文元信息徽章 3 个示范插件，将在阶段 6 接入并支持一键启停。
            </p>
            <Link
              href="/admin/plugins"
              className="mt-3 inline-flex rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#3B5BDB] transition-colors hover:bg-[#EEF2FF]"
            >
              前往插件管理 →
            </Link>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
