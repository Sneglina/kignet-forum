import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const isHidden = Boolean(body.isHidden);

    if (name.length < 1 || name.length > 30) {
      return NextResponse.json(
        { error: "分组名称需在 1 到 30 个字符之间" },
        { status: 400 }
      );
    }

    const count = await prisma.album.count({ where: { userId: user.id } });
    if (count >= 20) {
      return NextResponse.json(
        { error: "最多创建 20 个相册分组" },
        { status: 400 }
      );
    }

    const album = await prisma.album.create({
      data: {
        userId: user.id,
        name,
        isHidden,
      },
      include: {
        photos: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (error) {
    console.error("创建相册分组失败:", error);
    return NextResponse.json({ error: "创建分组失败，请稍后重试" }, { status: 500 });
  }
}
