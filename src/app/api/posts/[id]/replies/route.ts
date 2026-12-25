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
      select: { id: true, status: true, lastFloorNumber: true },
    });

    if (!post || post.status !== "PUBLISHED") {
      return NextResponse.json({ error: "帖子不存在或尚未发布" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const content = typeof body.content === "string" ? body.content.trim() : "";
    const rawParentId =
      typeof body.parentId === "string" ? body.parentId.trim() : "";
    const rawReplyToUserId =
      typeof body.replyToUserId === "string" ? body.replyToUserId.trim() : "";

    if (content.length < 1) {
      return NextResponse.json({ error: "回复内容不能为空" }, { status: 400 });
    }
    if (content.length > 2000) {
      return NextResponse.json({ error: "回复内容不能超过 2000 字" }, { status: 400 });
    }

    // 楼中楼回复（严格保持两级结构）
    if (rawParentId) {
      const targetParent = await prisma.reply.findUnique({
        where: { id: rawParentId },
        select: { id: true, postId: true, parentId: true, authorId: true },
      });
      if (!targetParent || targetParent.postId !== postId) {
        return NextResponse.json({ error: "回复的目标楼层不存在" }, { status: 404 });
      }

      const rootParentId = targetParent.parentId ?? targetParent.id;

      let verifiedReplyToUserId: string | null = null;
      if (rawReplyToUserId) {
        const targetUser = await prisma.user.findUnique({
          where: { id: rawReplyToUserId },
          select: { id: true },
        });
        if (targetUser) {
          verifiedReplyToUserId = targetUser.id;
        }
      }

      const reply = await prisma.reply.create({
        data: {
          content,
          floorNumber: 0,
          postId,
          authorId: user.id,
          parentId: rootParentId,
          replyToUserId: verifiedReplyToUserId,
        },
        include: {
          author: {
            select: { id: true, username: true, role: true, avatarUrl: true },
          },
          replyToUser: {
            select: { id: true, username: true },
          },
        },
      });

      return NextResponse.json({ reply }, { status: 201 });
    }

    // 主楼层回复：使用 Post.lastFloorNumber 永久单调递增，删除楼层也不重排
    const reply = await prisma.$transaction(async (tx) => {
      const currentPost = await tx.post.findUnique({
        where: { id: postId },
        select: { lastFloorNumber: true },
      });
      const maxExisting = await tx.reply.findFirst({
        where: { postId, parentId: null },
        orderBy: { floorNumber: "desc" },
        select: { floorNumber: true },
      });

      const nextFloor =
        Math.max(currentPost?.lastFloorNumber ?? 0, maxExisting?.floorNumber ?? 0) +
        1;

      await tx.post.update({
        where: { id: postId },
        data: { lastFloorNumber: nextFloor },
      });

      return tx.reply.create({
        data: {
          content,
          floorNumber: nextFloor,
          postId,
          authorId: user.id,
        },
        include: {
          author: {
            select: { id: true, username: true, role: true, avatarUrl: true },
          },
          replyToUser: {
            select: { id: true, username: true },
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
