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
      select: { id: true, authorId: true, isDeleted: true },
    });

    if (!reply) {
      return NextResponse.json({ error: "回复不存在" }, { status: 404 });
    }
    if (reply.isDeleted) {
      return NextResponse.json({ error: "该楼层已被删除" }, { status: 400 });
    }
    if (reply.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "没有权限删除这条回复" }, { status: 403 });
    }

    // 软删除：保留原楼层号与占位记录，避免后续楼层重排
    await prisma.reply.update({
      where: { id },
      data: {
        isDeleted: true,
        content: "",
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除回复失败:", error);
    return NextResponse.json({ error: "删除失败，请稍后重试" }, { status: 500 });
  }
}
