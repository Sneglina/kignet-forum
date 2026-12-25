import type { ForumPlugin } from "@/plugins/types";

export const watermarkNoticePlugin: ForumPlugin = {
  id: "watermark-notice",
  name: "返图水印与版权声明",
  version: "1.0.0",
  description:
    "在包含图片的帖文图集下方自动展示版权与禁二传声明条，保护同好返图与摄影作品权益。",
  category: "社区规范",
  defaultEnabled: true,
  defaultSettings: {
    onlyPhotosBoard: false,
    noticeText:
      "本帖影像由作者原创分享，未经本人授权请勿二次转载、商用或用于 AI 训练。",
  },
  settingSchema: [
    {
      key: "onlyPhotosBoard",
      label: "仅在「美照返图」版块显示",
      type: "boolean",
      help: "关闭时，所有附带图片的帖子都会展示声明条",
    },
    {
      key: "noticeText",
      label: "声明提示文案",
      type: "textarea",
      placeholder: "输入展示在图集下方的版权声明文案...",
    },
  ],
  hooks: {
    getPostBanner(ctx, settings) {
      if (ctx.imageCount <= 0) return null;
      const onlyPhotos = Boolean(settings.onlyPhotosBoard);
      if (onlyPhotos && ctx.category !== "photos") return null;

      const noticeText =
        typeof settings.noticeText === "string" && settings.noticeText.trim()
          ? settings.noticeText.trim()
          : "本帖影像由作者原创分享，未经本人授权请勿二次转载、商用或用于 AI 训练。";

      return {
        pluginId: "watermark-notice",
        title: `影像版权提示 · @${ctx.authorName}`,
        description: noticeText,
        tone: "indigo",
      };
    },
  },
};
