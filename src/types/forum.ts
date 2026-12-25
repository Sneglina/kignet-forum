export type PostCategory = "photos" | "chat" | "qa" | "events";
export type PostStatus = "PUBLISHED" | "DRAFT";
export type CoverThemeId = "mist" | "indigo" | "slate" | "dawn";
export type KigIdentityId = "kiger" | "photographer" | "handler" | "newbie";

export interface CategoryMeta {
  id: PostCategory;
  label: string;
  description: string;
}

export const FORUM_CATEGORIES: CategoryMeta[] = [
  {
    id: "photos",
    label: "美照返图",
    description: "外拍、场照、居家日常晒图与图集分享",
  },
  {
    id: "chat",
    label: "日常闲聊",
    description: "普通帖子、碎碎念与轻松交流",
  },
  {
    id: "qa",
    label: "经验问答",
    description: "妆造、假发、肤衣、拍摄与收纳保养互助",
  },
  {
    id: "events",
    label: "活动约伴",
    description: "漫展/娃聚动态、同好约伴、找摄影或后勤",
  },
];

export const CATEGORY_MAP: Record<PostCategory, CategoryMeta> =
  Object.fromEntries(FORUM_CATEGORIES.map((c) => [c.id, c])) as Record<
    PostCategory,
    CategoryMeta
  >;

export function isValidCategory(value: string): value is PostCategory {
  return value in CATEGORY_MAP;
}

export interface CoverThemeMeta {
  id: CoverThemeId;
  label: string;
  className: string;
}

export const PROFILE_COVER_THEMES: CoverThemeMeta[] = [
  {
    id: "mist",
    label: "冷雾蓝灰",
    className: "bg-gradient-to-r from-[#E2E8F0] via-[#EEF2F6] to-[#DBEAFE]",
  },
  {
    id: "indigo",
    label: "靛青夜空",
    className: "bg-gradient-to-r from-[#3B5BDB] via-[#4C6EF5] to-[#748FFC]",
  },
  {
    id: "slate",
    label: "极简石板",
    className: "bg-gradient-to-r from-[#334155] via-[#475569] to-[#64748B]",
  },
  {
    id: "dawn",
    label: "晨光冰青",
    className: "bg-gradient-to-r from-[#CFFAFE] via-[#E0F2FE] to-[#EEF2FF]",
  },
];

export const COVER_THEME_MAP: Record<CoverThemeId, CoverThemeMeta> =
  Object.fromEntries(PROFILE_COVER_THEMES.map((t) => [t.id, t])) as Record<
    CoverThemeId,
    CoverThemeMeta
  >;

export function isValidCoverTheme(value: string): value is CoverThemeId {
  return value in COVER_THEME_MAP;
}

export interface KigIdentityMeta {
  id: KigIdentityId;
  label: string;
}

export const KIG_IDENTITIES: KigIdentityMeta[] = [
  { id: "kiger", label: "Kiger" },
  { id: "photographer", label: "摄影" },
  { id: "handler", label: "后勤 / 毛娘" },
  { id: "newbie", label: "观望萌新" },
];

export const IDENTITY_MAP: Record<KigIdentityId, KigIdentityMeta> =
  Object.fromEntries(KIG_IDENTITIES.map((i) => [i.id, i])) as Record<
    KigIdentityId,
    KigIdentityMeta
  >;

export function isValidIdentity(value: string): value is KigIdentityId {
  return value in IDENTITY_MAP;
}

export function parseCharacterTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,，、\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 5);
}
