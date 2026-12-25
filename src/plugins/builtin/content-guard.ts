import type { ForumPlugin } from "@/plugins/types";

export const contentGuardPlugin: ForumPlugin = {
  id: "content-guard",
  name: "社区友善度守卫",
  version: "1.0.0",
  description:
    "在发帖与回复提交前执行轻量关键词检测，拦截交易引流、广告刷屏或不友善用语，守住无交易交流社区边界。",
  category: "安全守卫",
  defaultEnabled: true,
  defaultSettings: {
    blockedKeywords: "代购广告, 刷单, 赌博, 私下交易, 引流加微, 闲鱼链接",
  },
  settingSchema: [
    {
      key: "blockedKeywords",
      label: "拦截关键词列表",
      type: "textarea",
      placeholder: "使用逗号分隔多个关键词",
      help: "命中任意关键词时将拦截发帖或回复（不区分大小写）",
    },
  ],
  hooks: {
    beforePublish(ctx, settings) {
      const raw =
        typeof settings.blockedKeywords === "string"
          ? settings.blockedKeywords
          : "";
      const keywords = raw
        .split(/[,，\n]+/)
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length > 0);

      if (keywords.length === 0) {
        return { allowed: true };
      }

      const fullText = `${ctx.title ?? ""}\n${ctx.content}`.toLowerCase();
      for (const word of keywords) {
        if (fullText.includes(word)) {
          return {
            allowed: false,
            reason: "内容未通过社区友善度守卫检测，请调整措辞后再提交",
          };
        }
      }

      return { allowed: true };
    },
  },
};
