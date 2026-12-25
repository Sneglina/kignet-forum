import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * 管理员为普通成员重置密码
 * 安全边界：仅管理员可调用，禁止在后台重置自己或其他管理员的密码
 */
export async function POST(request: Request, context: RouteContext) {
  const currentUser = await getCurrentUser();
  if (!currentUser || currentUser.role !== "ADMIN") {
    return NextResponse.json({ error: "仅管理员可执行此操作" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 6 || newPassword.length > 64) {
      return NextResponse.json(
        { error: "新密码长度需在 6 到 64 位之间" },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true },
    });

    if (!target) {
      return NextResponse.json({ error: "目标用户不存在" }, { status: 404 });
    }

    if (target.id === currentUser.id) {
      return NextResponse.json(
        { error: "不能在后台重置自己的密码，请前往「账号设置」修改" },
        { status: 400 }
      );
    }

    if (target.role === "ADMIN") {
      return NextResponse.json(
        { error: "出于安全限制，不能在后台重置其他管理员的密码" },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    return NextResponse.json({
      ok: true,
      username: target.username,
    });
  } catch (error) {
    console.error("后台重置密码失败:", error);
    return NextResponse.json(
      { error: "重置密码失败，请稍后重试" },
      { status: 500 }
    );
  }
}
