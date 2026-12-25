import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再收藏" }, { status: 401 });
  }

  try {
    const { id: postId } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });

    if (!post || post.status !== "PUBLISHED") {
      return NextResponse.json({ error: "帖子不存在或未发布" }, { status: 404 });
    }

    const existing = await prisma.bookmark.findUnique({
      where: {
        userId_postId: {
          userId: user.id,
          postId,
        },
      },
      select: { id: true },
    });

    let bookmarked = false;
    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      bookmarked = false;
    } else {
      await prisma.bookmark.create({
        data: { userId: user.id, postId },
      });
      bookmarked = true;
    }

    const count = await prisma.bookmark.count({ where: { postId } });
    return NextResponse.json({ bookmarked, count });
  } catch (error) {
    console.error("收藏操作失败:", error);
    return NextResponse.json({ error: "操作失败，请稍后重试" }, { status: 500 });
  }
}
