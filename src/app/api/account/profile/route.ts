import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isValidCoverTheme } from "@/types/forum";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    const rawAvatar = typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "";
    const coverTheme = typeof body.coverTheme === "string" ? body.coverTheme.trim() : user.coverTheme;

    if (username.length < 2 || username.length > 20) {
      return NextResponse.json(
        { error: "昵称长度需在 2 到 20 个字符之间" },
        { status: 400 }
      );
    }
    if (bio.length > 160) {
      return NextResponse.json(
        { error: "个性签名不能超过 160 字" },
        { status: 400 }
      );
    }
    if (rawAvatar && !/^\/uploads\/[a-zA-Z0-9._-]+$/.test(rawAvatar)) {
      return NextResponse.json(
        { error: "头像地址不合法，请重新上传" },
        { status: 400 }
      );
    }
    if (!isValidCoverTheme(coverTheme)) {
      return NextResponse.json({ error: "所选封面主题不存在" }, { status: 400 });
    }

    if (username !== user.username) {
      const taken = await prisma.user.findUnique({
        where: { username },
        select: { id: true },
      });
      if (taken && taken.id !== user.id) {
        return NextResponse.json({ error: "该昵称已被其他用户使用" }, { status: 409 });
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        username,
        bio: bio || null,
        avatarUrl: rawAvatar || null,
        coverTheme,
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        bio: true,
        avatarUrl: true,
        coverTheme: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("更新个人资料失败:", error);
    return NextResponse.json({ error: "保存失败，请稍后重试" }, { status: 500 });
  }
}
