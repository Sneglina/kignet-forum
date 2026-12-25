import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const newEmail =
      typeof body.newEmail === "string" ? body.newEmail.trim().toLowerCase() : "";
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return NextResponse.json({ error: "请输入有效的新邮箱地址" }, { status: 400 });
    }
    if (!currentPassword) {
      return NextResponse.json({ error: "请输入当前密码以验证身份" }, { status: 400 });
    }
    if (newEmail === user.email) {
      return NextResponse.json({ error: "新邮箱与当前邮箱相同" }, { status: 400 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!dbUser || !verifyPassword(currentPassword, dbUser.passwordHash)) {
      return NextResponse.json({ error: "当前密码不正确" }, { status: 400 });
    }

    const taken = await prisma.user.findUnique({
      where: { email: newEmail },
      select: { id: true },
    });
    if (taken && taken.id !== user.id) {
      return NextResponse.json({ error: "该邮箱已被其他账号使用" }, { status: 409 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { email: newEmail },
    });

    return NextResponse.json({ ok: true, email: newEmail });
  } catch (error) {
    console.error("修改邮箱失败:", error);
    return NextResponse.json({ error: "修改邮箱失败，请稍后重试" }, { status: 500 });
  }
}
