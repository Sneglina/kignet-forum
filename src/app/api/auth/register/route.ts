import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, hashPassword, validateUsername } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    const usernameError = validateUsername(username);
    if (usernameError) {
      return NextResponse.json({ error: usernameError }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "请输入有效的邮箱地址" }, { status: 400 });
    }
    if (password.length < 6 || password.length > 64) {
      return NextResponse.json(
        { error: "密码长度需在 6 到 64 位之间" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === email) {
        return NextResponse.json({ error: "该邮箱已被注册" }, { status: 409 });
      }
      return NextResponse.json({ error: "该昵称已被使用" }, { status: 409 });
    }

    const userCount = await prisma.user.count();
    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash: hashPassword(password),
        // 首位注册用户默认设为管理员，方便演示插件管理页
        role: userCount === 0 ? "ADMIN" : "USER",
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        bio: true,
        createdAt: true,
      },
    });

    await createSessionCookie(user.id);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("注册接口错误:", error);
    return NextResponse.json({ error: "注册失败，请稍后重试" }, { status: 500 });
  }
}
