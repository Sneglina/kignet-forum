import Link from "next/link";

const ADMIN_TABS = [
  { href: "/admin", label: "数据总览" },
  { href: "/admin/plugins", label: "插件管理" },
  { href: "/admin/content", label: "内容管理" },
  { href: "/admin/users", label: "用户与权限" },
];

interface AdminNavProps {
  activePath: string;
}

export function AdminNav({ activePath }: AdminNavProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9F0] bg-white px-5 py-3.5">
      <div>
        <h1 className="text-base font-semibold text-[#18181B]">管理员工作台</h1>
        <p className="mt-0.5 text-xs text-[#71717A]">
          管理插件启停、社区内容与成员权限
        </p>
      </div>
      <nav className="flex flex-wrap items-center gap-1.5">
        {ADMIN_TABS.map((tab) => {
          const active = activePath === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-[#3B5BDB] text-white"
                  : "text-[#52525B] hover:bg-[#F5F7FA] hover:text-[#18181B]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function AdminForbidden({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-[#E5E9F0] bg-white p-8 text-center">
      <p className="text-base font-semibold text-[#18181B]">
        仅管理员可访问此页面
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
        {isLoggedIn
          ? "当前登录账号为普通社区成员，无权进入后台管理与插件配置。"
          : "请先使用管理员账号登录后再访问管理后台。"}
      </p>
      <div className="mt-5 flex items-center justify-center gap-2.5">
        <Link
          href="/"
          className="rounded-lg border border-[#E5E9F0] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F5F7FA]"
        >
          返回首页
        </Link>
        {!isLoggedIn && (
          <Link
            href="/login"
            className="rounded-lg bg-[#3B5BDB] px-4 py-2 text-xs font-medium text-white hover:bg-[#314DC0]"
          >
            前往登录
          </Link>
        )}
      </div>
    </div>
  );
}
