import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runBeforePublishHooks } from "@/plugins/registry";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const partnerId = (searchParams.get("with") ?? "").trim();

    if (!partnerId) {
      return NextResponse.json({ error: "缺少对话用户 ID" }, { status: 400 });
    }

    const partner = await prisma.user.findUnique({
      where: { id: partnerId },
      select: {
        id: true,
        username: true,
        role: true,
        avatarUrl: true,
        allowMessages: true,
      },
    });

    if (!partner) {
      return NextResponse.json({ error: "对方账号不存在" }, { status: 404 });
    }

    // 读取对话时将对方发给自己的未读消息标为已读
    await prisma.directMessage.updateMany({
      where: {
        senderId: partnerId,
        receiverId: user.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    const messages = await prisma.directMessage.findMany({
      where: {
        OR: [
          { senderId: user.id, receiverId: partnerId },
          { senderId: partnerId, receiverId: user.id },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });

    return NextResponse.json({ partner, messages });
  } catch (error) {
    console.error("读取私信对话失败:", error);
    return NextResponse.json({ error: "读取私信失败，请稍后重试" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再发送私信" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const receiverId =
      typeof body.receiverId === "string" ? body.receiverId.trim() : "";
    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    if (!receiverId) {
      return NextResponse.json({ error: "缺少收件人" }, { status: 400 });
    }
    if (receiverId === user.id) {
      return NextResponse.json({ error: "不能给自己发送私信" }, { status: 400 });
    }
    if (content.length < 1) {
      return NextResponse.json({ error: "私信内容不能为空" }, { status: 400 });
    }
    if (content.length > 1000) {
      return NextResponse.json(
        { error: "单条私信不能超过 1000 字" },
        { status: 400 }
      );
    }

    const receiver = await prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true, allowMessages: true },
    });
    if (!receiver) {
      return NextResponse.json({ error: "收件人不存在" }, { status: 404 });
    }
    if (!receiver.allowMessages && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "对方已关闭站内私信接收" },
        { status: 403 }
      );
    }

    // 同步经过社区友善度守卫校验
    const guard = await runBeforePublishHooks({
      kind: "reply",
      content,
    });
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 400 });
    }

    const message = await prisma.directMessage.create({
      data: {
        senderId: user.id,
        receiverId,
        content,
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("发送私信失败:", error);
    return NextResponse.json({ error: "发送失败，请稍后重试" }, { status: 500 });
  }
}
