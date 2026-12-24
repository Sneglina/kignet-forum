import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  try {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("退出登录接口错误:", error);
    return NextResponse.json({ error: "退出失败，请稍后重试" }, { status: 500 });
  }
}
