import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookie,
  getCurrentUser,
  verifyPassword,
} from "@/lib/auth";

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const password =
      body && typeof body.password === "string" ? body.password : "";

    if (!password) {
      return NextResponse.json(
        { error: "请输入当前密码以确认注销账号" },
        { status: 400 }
      );
    }

    // 防止全站唯一管理员注销导致系统无管理员
    if (user.role === "ADMIN") {
      const adminCount = await prisma.user.count({
        where: { role: "ADMIN" },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "当前账号是全站唯一管理员，请先指定其他管理员后再注销" },
          { status: 400 }
        );
      }
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });

    if (!dbUser || !verifyPassword(password, dbUser.passwordHash)) {
      return NextResponse.json({ error: "密码不正确，无法注销" }, { status: 400 });
    }

    await prisma.user.delete({ where: { id: user.id } });
    await clearSessionCookie();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("注销账号失败:", error);
    return NextResponse.json({ error: "注销失败，请稍后重试" }, { status: 500 });
  }
}
