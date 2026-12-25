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

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryParam = searchParams.get("category") ?? "";
    const query = (searchParams.get("q") ?? "").trim();

    const where: {
      status: string;
      category?: string;
      OR?: Array<{ title?: { contains: string }; content?: { contains: string } }>;
    } = {
      status: "PUBLISHED",
    };

    if (categoryParam && isValidCategory(categoryParam)) {
      where.category = categoryParam;
    }
    if (query) {
      where.OR = [
        { title: { contains: query } },
        { content: { contains: query } },
      ];
    }

    const posts = await prisma.post.findMany({
      where,
      orderBy: { createdAt: "desc" },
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

    return NextResponse.json({ posts });
  } catch (error) {
    console.error("获取帖子列表失败:", error);
    return NextResponse.json({ error: "获取帖子列表失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再发帖" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "photos";
    const status = body.status === "DRAFT" ? "DRAFT" : "PUBLISHED";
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

    const post = await prisma.post.create({
      data: {
        title,
        content,
        category,
        status,
        authorId: user.id,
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

    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    console.error("创建帖子失败:", error);
    return NextResponse.json({ error: "保存失败，请稍后重试" }, { status: 500 });
  }
}
