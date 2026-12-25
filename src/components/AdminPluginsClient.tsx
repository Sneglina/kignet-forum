"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PluginRuntimeInfo } from "@/plugins/types";

interface AdminPluginsClientProps {
  initialPlugins: PluginRuntimeInfo[];
}

export function AdminPluginsClient({
  initialPlugins,
}: AdminPluginsClientProps) {
  const router = useRouter();
  const [plugins, setPlugins] = useState<PluginRuntimeInfo[]>(initialPlugins);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draftSettings, setDraftSettings] = useState<
    Record<string, Record<string, string | boolean>>
  >(() =>
    Object.fromEntries(initialPlugins.map((p) => [p.id, { ...p.settings }]))
  );
  const [messages, setMessages] = useState<
    Record<string, { type: "ok" | "err"; text: string }>
  >({});

  async function handleToggle(plugin: PluginRuntimeInfo) {
    setBusyId(plugin.id);
    setMessages((prev) => {
      const next = { ...prev };
      delete next[plugin.id];
      return next;
    });

    const nextEnabled = !plugin.enabled;
    try {
      const res = await fetch("/api/admin/plugins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plugin.id, enabled: nextEnabled }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plugin?: PluginRuntimeInfo;
        error?: string;
      };
      if (!res.ok || !data.plugin) {
        setMessages((prev) => ({
          ...prev,
          [plugin.id]: { type: "err", text: data.error || "切换失败" },
        }));
        return;
      }

      setPlugins((prev) =>
        prev.map((p) => (p.id === plugin.id ? data.plugin! : p))
      );
      setMessages((prev) => ({
        ...prev,
        [plugin.id]: {
          type: "ok",
          text: nextEnabled ? "已启用，前台实时生效" : "已停用，前台挂载已关闭",
        },
      }));
      router.refresh();
    } catch {
      setMessages((prev) => ({
        ...prev,
        [plugin.id]: { type: "err", text: "网络请求失败" },
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings(pluginId: string) {
    setBusyId(pluginId);
    setMessages((prev) => {
      const next = { ...prev };
      delete next[pluginId];
      return next;
    });

    try {
      const res = await fetch("/api/admin/plugins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pluginId,
          settings: draftSettings[pluginId] ?? {},
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plugin?: PluginRuntimeInfo;
        error?: string;
      };
      if (!res.ok || !data.plugin) {
        setMessages((prev) => ({
          ...prev,
          [pluginId]: { type: "err", text: data.error || "保存配置失败" },
        }));
        return;
      }

      setPlugins((prev) =>
        prev.map((p) => (p.id === pluginId ? data.plugin! : p))
      );
      setDraftSettings((prev) => ({
        ...prev,
        [pluginId]: { ...data.plugin!.settings },
      }));
      setMessages((prev) => ({
        ...prev,
        [pluginId]: { type: "ok", text: "插件参数已保存并生效" },
      }));
      router.refresh();
    } catch {
      setMessages((prev) => ({
        ...prev,
        [pluginId]: { type: "err", text: "网络请求失败" },
      }));
    } finally {
      setBusyId(null);
    }
  }

  function updateField(
    pluginId: string,
    key: string,
    value: string | boolean
  ) {
    setDraftSettings((prev) => ({
      ...prev,
      [pluginId]: {
        ...(prev[pluginId] ?? {}),
        [key]: value,
      },
    }));
  }

  return (
    <div className="space-y-4">
      {plugins.map((plugin) => {
        const isBusy = busyId === plugin.id;
        const fields = draftSettings[plugin.id] ?? plugin.settings;
        const msg = messages[plugin.id];

        return (
          <section
            key={plugin.id}
            className="rounded-xl border border-[#E5E9F0] bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#18181B]">
                    {plugin.name}
                  </h2>
                  <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                    {plugin.category}
                  </span>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    v{plugin.version}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      plugin.enabled
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-[#F1F5F9] text-[#64748B]"
                    }`}
                  >
                    {plugin.enabled ? "运行中" : "已停用"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                  {plugin.description}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={plugin.enabled}
                disabled={isBusy}
                onClick={() => handleToggle(plugin)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                  plugin.enabled ? "bg-[#3B5BDB]" : "bg-[#CBD5E1]"
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    plugin.enabled ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            {/* 插件参数配置区 */}
            {plugin.settingSchema.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-[#F1F5F9] pt-4">
                {plugin.settingSchema.map((field) => {
                  const val = fields[field.key];
                  if (field.type === "boolean") {
                    const checked = Boolean(val);
                    return (
                      <label
                        key={field.key}
                        className="flex cursor-pointer items-start gap-2.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            updateField(plugin.id, field.key, e.target.checked)
                          }
                          className="mt-0.5 rounded border-[#CBD5E1] text-[#3B5BDB]"
                        />
                        <span>
                          <span className="font-medium text-[#18181B]">
                            {field.label}
                          </span>
                          {field.help && (
                            <span className="block text-[11px] text-[#71717A]">
                              {field.help}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  }

                  return (
                    <div key={field.key}>
                      <label className="mb-1 block text-xs font-medium text-[#18181B]">
                        {field.label}
                      </label>
                      {field.type === "textarea" ? (
                        <textarea
                          rows={2}
                          value={typeof val === "string" ? val : ""}
                          onChange={(e) =>
                            updateField(plugin.id, field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          className="w-full resize-y rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB] focus:bg-white"
                        />
                      ) : (
                        <input
                          type="text"
                          value={typeof val === "string" ? val : ""}
                          onChange={(e) =>
                            updateField(plugin.id, field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#3B5BDB] focus:bg-white"
                        />
                      )}
                      {field.help && (
                        <p className="mt-1 text-[11px] text-[#71717A]">
                          {field.help}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div>
                    {msg && (
                      <span
                        className={`text-xs ${
                          msg.type === "ok"
                            ? "text-emerald-700"
                            : "text-red-600"
                        }`}
                      >
                        {msg.text}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSaveSettings(plugin.id)}
                    className="rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F7FA] disabled:opacity-60"
                  >
                    {isBusy ? "保存中..." : "保存配置"}
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
