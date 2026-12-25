import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 单张最大 5MB
const MAX_FILES_PER_REQUEST = 9;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再上传图片" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const rawFiles = formData.getAll("files");
    const files = rawFiles.filter((item): item is File => item instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: "请选择至少一张图片" }, { status: 400 });
    }
    if (files.length > MAX_FILES_PER_REQUEST) {
      return NextResponse.json(
        { error: `单次最多上传 ${MAX_FILES_PER_REQUEST} 张图片` },
        { status: 400 }
      );
    }

    for (const file of files) {
      if (!(file.type in ALLOWED_TYPES)) {
        return NextResponse.json(
          { error: `不支持的图片格式：${file.name}（仅支持 JPG / PNG / WebP / GIF）` },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `图片过大：${file.name}（单张不能超过 5MB）` },
          { status: 400 }
        );
      }
    }

    const useVercelBlob = Boolean(
      process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID
    );

    if (useVercelBlob) {
      const urls: string[] = [];
      for (const file of files) {
        const ext = ALLOWED_TYPES[file.type];
        const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
        const blob = await put(`uploads/${filename}`, file, {
          access: "public",
        });
        urls.push(blob.url);
      }
      return NextResponse.json({ urls }, { status: 201 });
    }

    if (process.env.VERCEL) {
      return NextResponse.json(
        { error: "云端图片存储尚未配置，请在 Vercel 项目的 Storage 中开通 Vercel Blob" },
        { status: 503 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const urls: string[] = [];
    for (const file of files) {
      const ext = ALLOWED_TYPES[file.type];
      const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, filename), buffer);
      urls.push(`/uploads/${filename}`);
    }

    return NextResponse.json({ urls }, { status: 201 });
  } catch (error) {
    console.error("图片上传失败:", error);
    return NextResponse.json({ error: "图片上传失败，请稍后重试" }, { status: 500 });
  }
}
