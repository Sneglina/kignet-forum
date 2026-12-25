import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (currentUser.role !== "ADMIN") {
    return NextResponse.json({ error: "仅管理员可执行角色调整" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const nextRole =
      body && (body.role === "ADMIN" || body.role === "USER")
        ? (body.role as "ADMIN" | "USER")
        : null;

    if (!nextRole) {
      return NextResponse.json({ error: "无效的角色类型" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true },
    });

    if (!target) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    if (target.role === "ADMIN" && nextRole === "USER") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "无法取消全站唯一管理员的权限，请先指定其他管理员" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role: nextRole },
      select: { id: true, username: true, role: true },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("更新用户角色失败:", error);
    return NextResponse.json({ error: "更新角色失败，请稍后重试" }, { status: 500 });
  }
}
