import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再回复" }, { status: 401 });
  }

  try {
    const { id: postId } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });

    if (!post || post.status !== "PUBLISHED") {
      return NextResponse.json({ error: "帖子不存在或尚未发布" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (content.length < 1) {
      return NextResponse.json({ error: "回复内容不能为空" }, { status: 400 });
    }
    if (content.length > 2000) {
      return NextResponse.json({ error: "回复内容不能超过 2000 字" }, { status: 400 });
    }

    // 在事务中分配永久递增楼层号，删除旧楼层也不会重排
    const reply = await prisma.$transaction(async (tx) => {
      const lastReply = await tx.reply.findFirst({
        where: { postId },
        orderBy: { floorNumber: "desc" },
        select: { floorNumber: true },
      });
      const nextFloor = (lastReply?.floorNumber ?? 0) + 1;

      return tx.reply.create({
        data: {
          content,
          floorNumber: nextFloor,
          isDeleted: false,
          postId,
          authorId: user.id,
        },
        include: {
          author: {
            select: { id: true, username: true, role: true, avatarUrl: true },
          },
        },
      });
    });

    return NextResponse.json({ reply }, { status: 201 });
  } catch (error) {
    console.error("发表回复失败:", error);
    return NextResponse.json({ error: "发表回复失败，请稍后重试" }, { status: 500 });
  }
}
