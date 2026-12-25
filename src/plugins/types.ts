export interface PostPluginContext {
  id: string;
  title: string;
  content: string;
  category: string;
  imageCount: number;
  authorName: string;
}

export interface ContentGuardContext {
  kind: "post" | "reply";
  title?: string;
  content: string;
}

export type ContentGuardResult =
  | { allowed: true }
  | { allowed: false; reason: string; matchedKeyword?: string };

export interface PluginBadgeItem {
  pluginId: string;
  label: string;
  tone?: "neutral" | "indigo" | "amber";
}

export interface PluginBannerItem {
  pluginId: string;
  title: string;
  description: string;
  tone?: "neutral" | "indigo";
}

export type PluginSettingField =
  | {
      key: string;
      label: string;
      type: "text" | "textarea";
      placeholder?: string;
      help?: string;
    }
  | {
      key: string;
      label: string;
      type: "boolean";
      help?: string;
    };

export interface ForumPlugin {
  id: string;
  name: string;
  version: string;
  description: string;
  category: "安全守卫" | "内容增强" | "社区规范";
  defaultEnabled: boolean;
  defaultSettings: Record<string, string | boolean>;
  settingSchema: PluginSettingField[];
  hooks?: {
    beforePublish?: (
      ctx: ContentGuardContext,
      settings: Record<string, string | boolean>
    ) => ContentGuardResult;
    getPostBadges?: (
      ctx: PostPluginContext,
      settings: Record<string, string | boolean>
    ) => PluginBadgeItem[];
    getPostBanner?: (
      ctx: PostPluginContext,
      settings: Record<string, string | boolean>
    ) => PluginBannerItem | null;
  };
}

export interface PluginRuntimeInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  category: "安全守卫" | "内容增强" | "社区规范";
  enabled: boolean;
  settings: Record<string, string | boolean>;
  settingSchema: PluginSettingField[];
  updatedAt: string | null;
}
