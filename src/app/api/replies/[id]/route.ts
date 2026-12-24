import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const reply = await prisma.reply.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!reply) {
      return NextResponse.json({ error: "回复不存在或已被删除" }, { status: 404 });
    }
    if (reply.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "没有权限删除这条回复" }, { status: 403 });
    }

    await prisma.reply.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除回复失败:", error);
    return NextResponse.json({ error: "删除失败，请稍后重试" }, { status: 500 });
  }
}
