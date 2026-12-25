import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { runBeforePublishHooks } from "@/plugins/registry";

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
    const reply = await prisma.reply.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, username: true, role: true, avatarUrl: true },
        },
        replyToUser: {
          select: { id: true, username: true },
        },
      },
    });

    if (!reply) {
      return NextResponse.json({ error: "回复不存在或已被删除" }, { status: 404 });
    }
    if (reply.authorId !== user.id) {
      return NextResponse.json({ error: "只能编辑自己发表的回复" }, { status: 403 });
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

    // 无实质变动时直接返回原数据，不写入 editedAt
    if (content === reply.content.trim()) {
      return NextResponse.json({ reply, unchanged: true });
    }

    // 编辑回复同样经过社区友善度守卫校验
    const guard = await runBeforePublishHooks({
      kind: "reply",
      content,
    });
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 400 });
    }

    const updated = await prisma.reply.update({
      where: { id },
      data: {
        content,
        editedAt: new Date(),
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

    return NextResponse.json({ reply: updated, unchanged: false });
  } catch (error) {
    console.error("编辑回复失败:", error);
    return NextResponse.json({ error: "保存失败，请稍后重试" }, { status: 500 });
  }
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
      select: { id: true, authorId: true },
    });

    if (!reply) {
      return NextResponse.json({ error: "回复不存在或已被删除" }, { status: 404 });
    }
    if (reply.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "没有权限删除这条回复" }, { status: 403 });
    }

    // 直接物理删除（不留占位条；主楼层号由 Post.lastFloorNumber 永久锁定）
    await prisma.reply.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除回复失败:", error);
    return NextResponse.json({ error: "删除失败，请稍后重试" }, { status: 500 });
  }
}
