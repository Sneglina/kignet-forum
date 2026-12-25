import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, validateUsername } from "@/lib/auth";
import {
  isValidCoverTheme,
  isValidIdentity,
  parseCharacterTags,
} from "@/types/forum";

function isSafeUploadUrl(url: string): boolean {
  return /^\/uploads\/[a-zA-Z0-9._-]+$/.test(url);
}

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

    // 支持图集页一键切换 hideGallery 快捷更新
    const keys = Object.keys(body);
    if (
      keys.length === 1 &&
      keys[0] === "hideGallery" &&
      typeof body.hideGallery === "boolean"
    ) {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { hideGallery: body.hideGallery },
        select: { id: true, hideGallery: true },
      });
      return NextResponse.json({ user: updated });
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    const rawAvatar = typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "";
    const rawCoverImg =
      typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() : "";
    const coverTheme =
      typeof body.coverTheme === "string" ? body.coverTheme.trim() : user.coverTheme;
    const rawIdentity =
      typeof body.identityTag === "string" ? body.identityTag.trim() : "";
    const rawCharacters =
      typeof body.characterTags === "string" ? body.characterTags.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const hideReplies =
      typeof body.hideReplies === "boolean" ? body.hideReplies : user.hideReplies;
    const hideGallery =
      typeof body.hideGallery === "boolean" ? body.hideGallery : user.hideGallery;
    const allowMessages =
      typeof body.allowMessages === "boolean" ? body.allowMessages : user.allowMessages;

    const usernameError = validateUsername(username);
    if (usernameError) {
      return NextResponse.json({ error: usernameError }, { status: 400 });
    }
    if (bio.length > 160) {
      return NextResponse.json(
        { error: "个性签名不能超过 160 字" },
        { status: 400 }
      );
    }
    if (city.length > 30) {
      return NextResponse.json(
        { error: "常驻城市不能超过 30 个字符" },
        { status: 400 }
      );
    }
    if (rawAvatar && !isSafeUploadUrl(rawAvatar)) {
      return NextResponse.json(
        { error: "头像地址不合法，请重新上传" },
        { status: 400 }
      );
    }
    if (rawCoverImg && !isSafeUploadUrl(rawCoverImg)) {
      return NextResponse.json(
        { error: "封面图片地址不合法，请重新上传" },
        { status: 400 }
      );
    }
    if (!isValidCoverTheme(coverTheme)) {
      return NextResponse.json({ error: "所选封面主题不存在" }, { status: 400 });
    }
    if (rawIdentity && !isValidIdentity(rawIdentity)) {
      return NextResponse.json({ error: "所选身份定位不合法" }, { status: 400 });
    }

    const parsedCharacters = parseCharacterTags(rawCharacters);
    if (parsedCharacters.some((tag) => tag.length > 20)) {
      return NextResponse.json(
        { error: "单个角色/娃设标签不能超过 20 个字符" },
        { status: 400 }
      );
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
        coverImageUrl: rawCoverImg || null,
        identityTag: rawIdentity || null,
        characterTags: parsedCharacters.length > 0 ? parsedCharacters.join(",") : null,
        city: city || null,
        hideReplies,
        hideGallery,
        allowMessages,
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        bio: true,
        avatarUrl: true,
        coverTheme: true,
        coverImageUrl: true,
        identityTag: true,
        characterTags: true,
        city: true,
        hideReplies: true,
        hideGallery: true,
        allowMessages: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("更新个人资料失败:", error);
    return NextResponse.json({ error: "保存失败，请稍后重试" }, { status: 500 });
  }
}
