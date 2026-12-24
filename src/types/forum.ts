export type PostCategory = "photos" | "chat" | "qa" | "events";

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
