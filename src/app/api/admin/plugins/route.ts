import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAllPluginsWithState, updatePluginConfig } from "@/plugins/registry";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "仅管理员可访问插件配置" }, { status: 403 });
  }

  try {
    const plugins = await getAllPluginsWithState();
    return NextResponse.json({ plugins });
  } catch (error) {
    console.error("读取插件列表失败:", error);
    return NextResponse.json({ error: "读取插件列表失败" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "仅管理员可修改插件配置" }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "请求数据格式不正确" }, { status: 400 });
    }

    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "缺少插件 ID" }, { status: 400 });
    }

    const enabled =
      typeof body.enabled === "boolean" ? body.enabled : undefined;
    const settings =
      body.settings && typeof body.settings === "object"
        ? (body.settings as Record<string, unknown>)
        : undefined;

    const updated = await updatePluginConfig(id, { enabled, settings });
    if (!updated) {
      return NextResponse.json({ error: "未找到指定的插件" }, { status: 404 });
    }

    return NextResponse.json({ plugin: updated });
  } catch (error) {
    console.error("更新插件配置失败:", error);
    return NextResponse.json({ error: "保存插件配置失败" }, { status: 500 });
  }
}
