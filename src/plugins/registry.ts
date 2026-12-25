import { prisma } from "@/lib/prisma";
import { contentGuardPlugin } from "@/plugins/builtin/content-guard";
import { postMetaBadgePlugin } from "@/plugins/builtin/post-meta-badge";
import { watermarkNoticePlugin } from "@/plugins/builtin/watermark-notice";
import type {
  ContentGuardContext,
  ContentGuardResult,
  ForumPlugin,
  PluginBadgeItem,
  PluginBannerItem,
  PluginRuntimeInfo,
  PostPluginContext,
} from "@/plugins/types";

export const BUILTIN_PLUGINS: ForumPlugin[] = [
  watermarkNoticePlugin,
  contentGuardPlugin,
  postMetaBadgePlugin,
];

const PLUGIN_MAP = new Map<string, ForumPlugin>(
  BUILTIN_PLUGINS.map((plugin) => [plugin.id, plugin])
);

function parseSettings(
  raw: string | null | undefined,
  defaults: Record<string, string | boolean>
): Record<string, string | boolean> {
  if (!raw) return { ...defaults };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...defaults };
    }
    const merged: Record<string, string | boolean> = { ...defaults };
    for (const [key, defaultVal] of Object.entries(defaults)) {
      const candidate = (parsed as Record<string, unknown>)[key];
      if (typeof candidate === typeof defaultVal) {
        merged[key] = candidate as string | boolean;
      }
    }
    return merged;
  } catch {
    return { ...defaults };
  }
}

export async function getAllPluginsWithState(): Promise<PluginRuntimeInfo[]> {
  const rows = await prisma.pluginConfig.findMany();
  const rowMap = new Map(rows.map((r) => [r.id, r]));

  return BUILTIN_PLUGINS.map((plugin) => {
    const row = rowMap.get(plugin.id);
    return {
      id: plugin.id,
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      category: plugin.category,
      enabled: row ? row.enabled : plugin.defaultEnabled,
      settings: parseSettings(row?.settings, plugin.defaultSettings),
      settingSchema: plugin.settingSchema,
      updatedAt: row ? row.updatedAt.toISOString() : null,
    };
  });
}

export async function updatePluginConfig(
  id: string,
  input: {
    enabled?: boolean;
    settings?: Record<string, unknown>;
  }
): Promise<PluginRuntimeInfo | null> {
  const plugin = PLUGIN_MAP.get(id);
  if (!plugin) return null;

  const existing = await prisma.pluginConfig.findUnique({ where: { id } });
  const nextEnabled =
    typeof input.enabled === "boolean"
      ? input.enabled
      : existing
      ? existing.enabled
      : plugin.defaultEnabled;

  const currentSettings = parseSettings(
    existing?.settings,
    plugin.defaultSettings
  );
  const nextSettings: Record<string, string | boolean> = { ...currentSettings };

  if (input.settings && typeof input.settings === "object") {
    for (const [key, defaultVal] of Object.entries(plugin.defaultSettings)) {
      const candidate = input.settings[key];
      if (typeof candidate === typeof defaultVal) {
        nextSettings[key] = candidate as string | boolean;
      }
    }
  }

  const saved = await prisma.pluginConfig.upsert({
    where: { id },
    create: {
      id,
      enabled: nextEnabled,
      settings: JSON.stringify(nextSettings),
    },
    update: {
      enabled: nextEnabled,
      settings: JSON.stringify(nextSettings),
    },
  });

  return {
    id: plugin.id,
    name: plugin.name,
    version: plugin.version,
    description: plugin.description,
    category: plugin.category,
    enabled: saved.enabled,
    settings: nextSettings,
    settingSchema: plugin.settingSchema,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function runBeforePublishHooks(
  ctx: ContentGuardContext
): Promise<ContentGuardResult> {
  const states = await getAllPluginsWithState();
  for (const state of states) {
    if (!state.enabled) continue;
    const plugin = PLUGIN_MAP.get(state.id);
    if (!plugin?.hooks?.beforePublish) continue;
    const result = plugin.hooks.beforePublish(ctx, state.settings);
    if (!result.allowed) {
      return result;
    }
  }
  return { allowed: true };
}

export async function collectPostDetailPluginData(
  ctx: PostPluginContext
): Promise<{
  badges: PluginBadgeItem[];
  banners: PluginBannerItem[];
}> {
  const states = await getAllPluginsWithState();
  const badges: PluginBadgeItem[] = [];
  const banners: PluginBannerItem[] = [];

  for (const state of states) {
    if (!state.enabled) continue;
    const plugin = PLUGIN_MAP.get(state.id);
    if (!plugin?.hooks) continue;

    if (plugin.hooks.getPostBadges) {
      badges.push(...plugin.hooks.getPostBadges(ctx, state.settings));
    }
    if (plugin.hooks.getPostBanner) {
      const banner = plugin.hooks.getPostBanner(ctx, state.settings);
      if (banner) {
        banners.push(banner);
      }
    }
  }

  return { badges, banners };
}
