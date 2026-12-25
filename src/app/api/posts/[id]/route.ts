import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { runBeforePublishHooks } from "@/plugins/registry";
import { isValidCategory } from "@/types/forum";

function sanitizeImageUrls(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((u): u is string => typeof u === "string")
    .map((u) => u.trim())
    .filter((u) => /^\/uploads\/[a-zA-Z0-9._-]+$/.test(u))
    .slice(0, 9);
}

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, username: true, role: true, avatarUrl: true },
        },
        images: {
          orderBy: { order: "asc" },
          select: { id: true, url: true, order: true },
        },
        _count: {
          select: { replies: true },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "帖子不存在或已被删除" }, { status: 404 });
    }
    if (post.status === "DRAFT") {
      const user = await getCurrentUser();
      if (!user || (user.id !== post.authorId && user.role !== "ADMIN")) {
        return NextResponse.json({ error: "无权查看此草稿" }, { status: 403 });
      }
    }

    return NextResponse.json({ post });
  } catch (error) {
    console.error("获取帖子详情失败:", error);
    return NextResponse.json({ error: "获取帖子详情失败" }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.post.findUnique({
      where: { id },
      select: { id: true, authorId: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "帖子不存在或已被删除" }, { status: 404 });
    }
    if (existing.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "没有权限编辑这篇帖子" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const status =
      body.status === "DRAFT" || body.status === "PUBLISHED"
        ? body.status
        : existing.status;
    const imageUrls = sanitizeImageUrls(body.imageUrls);

    if (title.length < 2 || title.length > 80) {
      return NextResponse.json(
        { error: "标题长度需在 2 到 80 个字符之间" },
        { status: 400 }
      );
    }
    if (status === "PUBLISHED" && content.length < 1 && imageUrls.length === 0) {
      return NextResponse.json(
        { error: "正文和图片至少需要填写一项" },
        { status: 400 }
      );
    }
    if (content.length > 10000) {
      return NextResponse.json(
        { error: "正文内容不能超过 10000 字" },
        { status: 400 }
      );
    }
    if (!isValidCategory(category)) {
      return NextResponse.json({ error: "所选版块不存在" }, { status: 400 });
    }

    if (status === "PUBLISHED") {
      const guard = await runBeforePublishHooks({
        kind: "post",
        title,
        content,
      });
      if (!guard.allowed) {
        return NextResponse.json({ error: guard.reason }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.postImage.deleteMany({ where: { postId: id } });
      return tx.post.update({
        where: { id },
        data: {
          title,
          content,
          category,
          status,
          images: {
            create: imageUrls.map((url, index) => ({
              url,
              order: index,
            })),
          },
        },
        include: {
          author: {
            select: { id: true, username: true, role: true, avatarUrl: true },
          },
          images: {
            orderBy: { order: "asc" },
            select: { id: true, url: true, order: true },
          },
          _count: {
            select: { replies: true },
          },
        },
      });
    });

    return NextResponse.json({ post: updated });
  } catch (error) {
    console.error("更新帖子失败:", error);
    return NextResponse.json({ error: "更新失败，请稍后重试" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.post.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "帖子不存在或已被删除" }, { status: 404 });
    }
    if (existing.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "没有权限删除这篇帖子" }, { status: 403 });
    }

    await prisma.post.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除帖子失败:", error);
    return NextResponse.json({ error: "删除失败，请稍后重试" }, { status: 500 });
  }
}
