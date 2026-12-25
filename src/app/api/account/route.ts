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
