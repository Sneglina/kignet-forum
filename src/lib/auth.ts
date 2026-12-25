import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE_NAME = "kignet_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 天

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || "kignet-dev-only-secret-please-set-in-env";
}

/**
 * 用户名白名单校验：仅允许中/日文、英文字母、数字、下划线和短横线
 * 自动拦截 @、空格/不可见字符、HTML/URL 特殊符号与控制字符
 */
export const USERNAME_REGEX = /^[\u4e00-\u9fff\u3040-\u30ff\u31f0-\u31ffA-Za-z0-9_-]+$/;

export function validateUsername(username: string): string | null {
  if (username.length < 2 || username.length > 20) {
    return "用户名长度需在 2 到 20 个字符之间";
  }
  if (!USERNAME_REGEX.test(username)) {
    return "用户名仅支持中/日文、英文字母、数字、下划线(_)和短横线(-)，不能包含空格、@ 或特殊符号";
  }
  return null;
}

/**
 * 使用 Node.js 内置 scrypt 对密码进行随机加盐哈希
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * 使用 timingSafeEqual 校验密码，防止时序攻击
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, "hex");
  if (derived.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derived, storedKey);
}

interface SessionPayload {
  userId: string;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.userId || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createSessionCookie(userId: string): Promise<void> {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const token = signToken({ userId, exp });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface SafeUser {
  id: string;
  username: string;
  email: string;
  role: string;
  bio: string | null;
  avatarUrl: string | null;
  coverTheme: string;
  coverImageUrl: string | null;
  identityTag: string | null;
  characterTags: string | null;
  city: string | null;
  hideReplies: boolean;
  hideGallery: boolean;
  allowMessages: boolean;
  createdAt: Date;
}

/**
 * 服务端读取当前登录用户（不包含 passwordHash）
 */
export async function getCurrentUser(): Promise<SafeUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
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
    return user;
  } catch (error) {
    console.error("getCurrentUser 查询失败:", error);
    return null;
  }
}
