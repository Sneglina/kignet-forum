import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id: albumId } = await context.params;
    const album = await prisma.album.findUnique({
      where: { id: albumId },
      select: { id: true, userId: true },
    });

    if (!album) {
      return NextResponse.json({ error: "相册分组不存在" }, { status: 404 });
    }
    if (album.userId !== user.id) {
      return NextResponse.json({ error: "只能向自己的分组上传图片" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const rawUrls = body && Array.isArray(body.urls) ? body.urls : [];
    const urls = rawUrls
      .filter((u: unknown): u is string => typeof u === "string")
      .map((u: string) => u.trim())
      .filter((u: string) => /^\/uploads\/[a-zA-Z0-9._-]+$/.test(u))
      .slice(0, 9);

    if (urls.length === 0) {
      return NextResponse.json({ error: "没有可保存的有效图片" }, { status: 400 });
    }

    const created = await prisma.$transaction(
      urls.map((url: string) =>
        prisma.albumPhoto.create({
          data: {
            albumId,
            url,
          },
        })
      )
    );

    return NextResponse.json({ photos: created }, { status: 201 });
  } catch (error) {
    console.error("保存相册图片失败:", error);
    return NextResponse.json({ error: "保存图片失败，请稍后重试" }, { status: 500 });
  }
}
