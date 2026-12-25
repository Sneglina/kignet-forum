import type { ForumPlugin, PluginBadgeItem } from "@/plugins/types";

export const postMetaBadgePlugin: ForumPlugin = {
  id: "post-meta-badge",
  name: "帖文元信息徽章",
  version: "1.0.0",
  description:
    "在帖子详情页顶部自动计算并展示正文字数、预计阅读时长与多图精选徽章，提升长帖与返图帖的浏览体验。",
  category: "内容增强",
  defaultEnabled: true,
  defaultSettings: {
    showReadTime: true,
    highlightPhotoSet: true,
  },
  settingSchema: [
    {
      key: "showReadTime",
      label: "展示字数与阅读时长",
      type: "boolean",
    },
    {
      key: "highlightPhotoSet",
      label: "3 张及以上图片显示「多图返图」徽章",
      type: "boolean",
    },
  ],
  hooks: {
    getPostBadges(ctx, settings) {
      const badges: PluginBadgeItem[] = [];
      const charCount = ctx.content.replace(/\s+/g, "").length;

      if (Boolean(settings.highlightPhotoSet) && ctx.imageCount >= 3) {
        badges.push({
          pluginId: "post-meta-badge",
          label: `多图返图 · ${ctx.imageCount}P`,
          tone: "indigo",
        });
      }

      if (Boolean(settings.showReadTime) && charCount > 0) {
        const minutes = Math.max(1, Math.ceil(charCount / 350));
        badges.push({
          pluginId: "post-meta-badge",
          label: `${charCount} 字 · 约 ${minutes} 分钟阅读`,
          tone: "neutral",
        });
      }

      return badges;
    },
  },
};
