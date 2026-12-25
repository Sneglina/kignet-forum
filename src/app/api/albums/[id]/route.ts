import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const album = await prisma.album.findUnique({
      where: { id },
      select: { id: true, userId: true, name: true, isHidden: true },
    });

    if (!album) {
      return NextResponse.json({ error: "相册分组不存在" }, { status: 404 });
    }
    if (album.userId !== user.id) {
      return NextResponse.json({ error: "只能管理自己的相册分组" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const data: { name?: string; isHidden?: boolean } = {};
    if (typeof body.name === "string") {
      const trimmed = body.name.trim();
      if (trimmed.length < 1 || trimmed.length > 30) {
        return NextResponse.json(
          { error: "分组名称需在 1 到 30 个字符之间" },
          { status: 400 }
        );
      }
      data.name = trimmed;
    }
    if (typeof body.isHidden === "boolean") {
      data.isHidden = body.isHidden;
    }

    const updated = await prisma.album.update({
      where: { id },
      data,
    });

    return NextResponse.json({ album: updated });
  } catch (error) {
    console.error("更新相册分组失败:", error);
    return NextResponse.json({ error: "更新分组失败，请稍后重试" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const album = await prisma.album.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!album) {
      return NextResponse.json({ error: "相册分组不存在" }, { status: 404 });
    }
    if (album.userId !== user.id) {
      return NextResponse.json({ error: "只能删除自己的相册分组" }, { status: 403 });
    }

    await prisma.album.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除相册分组失败:", error);
    return NextResponse.json({ error: "删除分组失败，请稍后重试" }, { status: 500 });
  }
}
