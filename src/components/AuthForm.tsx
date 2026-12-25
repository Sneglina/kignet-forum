"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const isRegister = mode === "register";

  const [username, setUsername] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { username, email, password }
        : { identifier, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "操作失败，请检查输入后重试");
        return;
      }

      window.location.href = "/";
    } catch {
      setError("网络请求失败，请确认本地服务正常运行");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-[#E5E9F0] bg-white p-7">
        <div className="mb-6 flex items-center gap-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B5BDB] text-base font-bold text-white">
              K
            </span>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-[#18181B]">
                KigNet
              </h1>
              <p className="text-xs text-[#71717A]">
                {isRegister ? "创建你的社区账号" : "欢迎回到 Kigurumi 交流社区"}
              </p>
            </div>
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister ? (
            <>
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-sm font-medium text-[#18181B]"
                >
                  用户名
                </label>
                <input
                  id="username"
                  type="text"
                  required
                  minLength={2}
                  maxLength={20}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="如：Lin_Kigu"
                  className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
                />
                <p className="mt-1 text-[11px] text-[#71717A]">
                  2–20 个字符，支持中/日文、字母、数字、下划线(_)和短横线(-)
                </p>
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-sm font-medium text-[#18181B]"
                >
                  邮箱
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
                />
              </div>
            </>
          ) : (
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-sm font-medium text-[#18181B]"
              >
                用户名或邮箱
              </label>
              <input
                id="identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="输入用户名或绑定邮箱"
                className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[#18181B]"
            >
              密码
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              maxLength={64}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? "至少 6 位密码" : "请输入密码"}
              className="w-full rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-2 text-sm text-[#18181B] outline-none transition-colors focus:border-[#3B5BDB] focus:ring-2 focus:ring-[#3B5BDB]/15"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#3B5BDB] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#314DC0] disabled:opacity-60"
          >
            {loading
              ? isRegister
                ? "注册中..."
                : "登录中..."
              : isRegister
              ? "完成注册"
              : "登录"}
          </button>
        </form>

        <div className="mt-5 border-t border-[#E5E9F0] pt-4 text-center text-xs text-[#71717A]">
          {isRegister ? (
            <>
              已有账号？{" "}
              <Link
                href="/login"
                className="font-medium text-[#3B5BDB] hover:underline"
              >
                去登录
              </Link>
            </>
          ) : (
            <>
              还没有账号？{" "}
              <Link
                href="/register"
                className="font-medium text-[#3B5BDB] hover:underline"
              >
                立即注册
              </Link>
            </>
          )}
          <div className="mt-2">
            <Link href="/" className="text-[#71717A] hover:text-[#18181B]">
              返回社区首页
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
