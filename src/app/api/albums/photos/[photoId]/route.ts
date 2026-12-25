import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ photoId: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { photoId } = await context.params;
    const photo = await prisma.albumPhoto.findUnique({
      where: { id: photoId },
      include: {
        album: { select: { userId: true } },
      },
    });

    if (!photo) {
      return NextResponse.json({ error: "图片不存在或已删除" }, { status: 404 });
    }
    if (photo.album.userId !== user.id) {
      return NextResponse.json({ error: "只能删除自己相册中的图片" }, { status: 403 });
    }

    await prisma.albumPhoto.delete({ where: { id: photoId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除相册图片失败:", error);
    return NextResponse.json({ error: "删除失败，请稍后重试" }, { status: 500 });
  }
}
