import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const rawIdentifier =
      typeof body.identifier === "string"
        ? body.identifier.trim()
        : typeof body.email === "string"
        ? body.email.trim()
        : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!rawIdentifier || !password) {
      return NextResponse.json({ error: "请输入用户名或邮箱和密码" }, { status: 400 });
    }

    const isEmail = rawIdentifier.includes("@");
    const user = isEmail
      ? await prisma.user.findUnique({
          where: { email: rawIdentifier.toLowerCase() },
        })
      : await prisma.user.findUnique({
          where: { username: rawIdentifier },
        });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "账号或密码不正确" }, { status: 401 });
    }

    await createSessionCookie(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        bio: user.bio,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("登录接口错误:", error);
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
