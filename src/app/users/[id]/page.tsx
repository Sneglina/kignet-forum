import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DraftDeleteButton } from "@/components/DraftDeleteButton";
import { ProfileGalleryManager } from "@/components/ProfileGalleryManager";
import { UserAvatar } from "@/components/UserAvatar";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  CATEGORY_MAP,
  COVER_THEME_MAP,
  IDENTITY_MAP,
  isValidCategory,
  isValidCoverTheme,
  isValidIdentity,
  parseCharacterTags,
} from "@/types/forum";

interface UserProfilePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export default async function UserProfilePage({
  params,
  searchParams,
}: UserProfilePageProps) {
  const currentUser = await getCurrentUser();
  const { id } = await params;
  const query = await searchParams;

  const profileUser = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      role: true,
      bio: true,
      avatarUrl: true,
      coverTheme: true,
      coverImageUrl: true,
      identityTag: true,
      characterTags: true,
      city: true,
      hideReplies: true,
      hideGallery: true,
      allowMessages: true,
      createdAt: true,
    },
  });

  if (!profileUser) {
    notFound();
  }

  const isSelf = currentUser?.id === profileUser.id;
  const requestedTab = query.tab ?? "posts";
  const activeTab =
    requestedTab === "gallery"
      ? "gallery"
      : requestedTab === "replies"
      ? "replies"
      : requestedTab === "bookmarks" && isSelf
      ? "bookmarks"
      : requestedTab === "drafts" && isSelf
      ? "drafts"
      : "posts";

  const [publishedPosts, drafts, replies, bookmarks, albums] = await Promise.all([
    prisma.post.findMany({
      where: { authorId: profileUser.id, status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      include: {
        images: {
          orderBy: { order: "asc" },
          select: { id: true, url: true },
        },
        _count: { select: { images: true, replies: true } },
      },
    }),
    isSelf
      ? prisma.post.findMany({
          where: { authorId: profileUser.id, status: "DRAFT" },
          orderBy: { updatedAt: "desc" },
          include: {
            _count: { select: { images: true } },
          },
        })
      : Promise.resolve([]),
    isSelf || !profileUser.hideReplies
      ? prisma.reply.findMany({
          where: { authorId: profileUser.id },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            post: { select: { id: true, title: true, status: true } },
          },
        })
      : Promise.resolve([]),
    isSelf
      ? prisma.bookmark.findMany({
          where: {
            userId: profileUser.id,
            post: { status: "PUBLISHED" },
          },
          orderBy: { createdAt: "desc" },
          include: {
            post: {
              include: {
                author: { select: { id: true, username: true } },
                images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
                _count: { select: { images: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    isSelf || !profileUser.hideGallery
      ? prisma.album.findMany({
          where: {
            userId: profileUser.id,
            ...(isSelf ? {} : { isHidden: false }),
          },
          orderBy: { createdAt: "desc" },
          include: {
            photos: {
              orderBy: { createdAt: "desc" },
              select: { id: true, url: true, caption: true, createdAt: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const postPhotoItems = publishedPosts.flatMap((post) =>
    post.images.map((img) => ({
      id: img.id,
      url: img.url,
      postId: post.id,
      postTitle: post.title,
    }))
  );

  const totalGalleryCount =
    albums.reduce((sum, a) => sum + a.photos.length, 0) + postPhotoItems.length;

  const visibleReplies = replies.filter((r) => r.post.status === "PUBLISHED");

  const coverMeta = isValidCoverTheme(profileUser.coverTheme)
    ? COVER_THEME_MAP[profileUser.coverTheme]
    : COVER_THEME_MAP.mist;
  const identityMeta =
    profileUser.identityTag && isValidIdentity(profileUser.identityTag)
      ? IDENTITY_MAP[profileUser.identityTag]
      : null;
  const characters = parseCharacterTags(profileUser.characterTags);

  return (
    <AppShell user={currentUser} activePath={`/users/${profileUser.id}`}>
      <div className="mx-auto max-w-4xl space-y-5">
        {/* 主页头部卡片（支持自定义封面图或预设渐变） */}
        <section className="overflow-hidden rounded-xl border border-[#E5E9F0] bg-white">
          <div className={`relative h-36 w-full sm:h-44 ${coverMeta.className}`}>
            {profileUser.coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profileUser.coverImageUrl}
                alt={`${profileUser.username} 的主页封面`}
                className="h-full w-full object-cover"
              />
            )}
          </div>

          <div className="px-6 pb-6">
            <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="relative z-10 rounded-full bg-white p-1 shadow-xs">
                  <UserAvatar
                    username={profileUser.username}
                    avatarUrl={profileUser.avatarUrl}
                    size="lg"
                  />
                </div>
                <div className="pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-semibold text-[#18181B]">
                      {profileUser.username}
                    </h1>
                    {profileUser.role === "ADMIN" && (
                      <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-medium text-[#3B5BDB]">
                        管理员
                      </span>
                    )}
                    {identityMeta && (
                      <span className="rounded border border-[#E5E9F0] bg-[#F5F7FA] px-2 py-0.5 text-[11px] font-medium text-[#334155]">
                        {identityMeta.label}
                      </span>
                    )}
                    {profileUser.city && (
                      <span className="text-xs text-[#71717A]">
                        · {profileUser.city}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    加入于 {formatDate(profileUser.createdAt)} ·{" "}
                    {publishedPosts.length} 篇帖子
                    {!profileUser.hideGallery || isSelf
                      ? ` · ${totalGalleryCount} 张图集`
                      : ""}
                    {!profileUser.hideReplies || isSelf
                      ? ` · ${visibleReplies.length} 条回复`
                      : ""}
                  </p>
                </div>
              </div>

              {isSelf && (
                <div className="flex items-center gap-2 pb-1">
                  <Link
                    href="/settings"
                    className="rounded-lg border border-[#E5E9F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F7FA]"
                  >
                    编辑资料 / 账号设置
                  </Link>
                  <Link
                    href="/posts/new"
                    className="rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#314DC0]"
                  >
                    + 发帖
                  </Link>
                </div>
              )}
              {!isSelf && currentUser && (
                <div className="flex items-center gap-2 pb-1">
                  {profileUser.allowMessages || currentUser.role === "ADMIN" ? (
                    <Link
                      href={`/messages?tab=dm&to=${profileUser.id}`}
                      className="rounded-lg bg-[#3B5BDB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#314DC0]"
                    >
                      发私信
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] px-3 py-1.5 text-xs text-[#71717A]">
                      对方已关闭私信
                    </span>
                  )}
                </div>
              )}
            </div>

            <p className="mt-4 text-sm text-[#52525B]">
              {profileUser.bio || "这个人还没有写个性签名。"}
            </p>

            {/* 常出角色 / 娃设标签 */}
            {characters.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#71717A]">常出 / 娃设：</span>
                {characters.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#E5E9F0] bg-[#F5F7FA] px-2.5 py-0.5 text-[11px] font-medium text-[#334155]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 标签切换 */}
        <section className="rounded-xl border border-[#E5E9F0] bg-white">
          <div className="flex flex-wrap border-b border-[#E5E9F0] px-4">
            <Link
              href={`/users/${profileUser.id}?tab=posts`}
              className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "posts"
                  ? "border-[#3B5BDB] text-[#3B5BDB]"
                  : "border-transparent text-[#52525B] hover:text-[#18181B]"
              }`}
            >
              {isSelf ? "我的帖子" : "TA 的帖子"}（{publishedPosts.length}）
            </Link>
            <Link
              href={`/users/${profileUser.id}?tab=gallery`}
              className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "gallery"
                  ? "border-[#3B5BDB] text-[#3B5BDB]"
                  : "border-transparent text-[#52525B] hover:text-[#18181B]"
              }`}
            >
              图集
              {!profileUser.hideGallery || isSelf
                ? `（${totalGalleryCount}）`
                : ""}
            </Link>
            <Link
              href={`/users/${profileUser.id}?tab=replies`}
              className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "replies"
                  ? "border-[#3B5BDB] text-[#3B5BDB]"
                  : "border-transparent text-[#52525B] hover:text-[#18181B]"
              }`}
            >
              {isSelf ? "我的回复" : "TA 的回复"}
              {!profileUser.hideReplies || isSelf
                ? `（${visibleReplies.length}）`
                : ""}
            </Link>
            {isSelf && (
              <>
                <Link
                  href={`/users/${profileUser.id}?tab=bookmarks`}
                  className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    activeTab === "bookmarks"
                      ? "border-[#3B5BDB] text-[#3B5BDB]"
                      : "border-transparent text-[#52525B] hover:text-[#18181B]"
                  }`}
                >
                  我的收藏（{bookmarks.length}）
                </Link>
                <Link
                  href={`/users/${profileUser.id}?tab=drafts`}
                  className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    activeTab === "drafts"
                      ? "border-[#3B5BDB] text-[#3B5BDB]"
                      : "border-transparent text-[#52525B] hover:text-[#18181B]"
                  }`}
                >
                  草稿箱（{drafts.length}）
                </Link>
              </>
            )}
          </div>

          <div className="p-5">
            {activeTab === "posts" &&
              (publishedPosts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#71717A]">
                  还没有发布过帖子。
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {publishedPosts.map((post) => {
                    const catMeta = isValidCategory(post.category)
                      ? CATEGORY_MAP[post.category]
                      : null;
                    return (
                      <li key={post.id} className="py-3.5 first:pt-0 last:pb-0">
                        <Link
                          href={`/posts/${post.id}`}
                          className="group flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {catMeta && (
                                <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                                  {catMeta.label}
                                </span>
                              )}
                              <span className="text-[11px] text-[#71717A]">
                                {formatDate(post.createdAt)}
                              </span>
                            </div>
                            <h3 className="mt-1.5 truncate text-sm font-semibold text-[#18181B] group-hover:text-[#3B5BDB]">
                              {post.title}
                            </h3>
                            <p className="mt-1 text-[11px] text-[#71717A]">
                              {post._count.images} 张图片 · {post._count.replies} 条回复
                            </p>
                          </div>
                          {post.images[0]?.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.images[0].url}
                              alt={post.title}
                              className="h-14 w-20 shrink-0 rounded-lg border border-[#E5E9F0] object-cover"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ))}

            {activeTab === "gallery" && (
              <ProfileGalleryManager
                isSelf={isSelf}
                initialHideGallery={profileUser.hideGallery}
                initialAlbums={albums.map((album) => ({
                  id: album.id,
                  name: album.name,
                  isHidden: album.isHidden,
                  photos: album.photos.map((photo) => ({
                    id: photo.id,
                    url: photo.url,
                    caption: photo.caption,
                    createdAt: photo.createdAt.toISOString(),
                  })),
                }))}
                postPhotos={postPhotoItems}
              />
            )}

            {activeTab === "replies" &&
              (!isSelf && profileUser.hideReplies ? (
                <div className="py-10 text-center text-xs text-[#71717A]">
                  该用户已在隐私设置中隐藏了回复记录。
                </div>
              ) : visibleReplies.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#71717A]">
                  还没有发表过回复。
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {visibleReplies.map((reply) => (
                    <li key={reply.id} className="py-3.5 first:pt-0 last:pb-0">
                      <Link href={`/posts/${reply.post.id}`} className="group block">
                        <p className="text-xs text-[#71717A]">
                          回复了{" "}
                          <span className="font-medium text-[#18181B] group-hover:text-[#3B5BDB]">
                            {reply.post.title}
                          </span>{" "}
                          · {reply.floorNumber > 0 ? `#${reply.floorNumber} 楼` : "楼中楼"} · {formatDate(reply.createdAt)}
                        </p>
                        <p className="mt-1.5 line-clamp-2 text-sm text-[#27272A]">
                          {reply.content}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ))}

            {activeTab === "bookmarks" &&
              isSelf &&
              (bookmarks.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#71717A]">
                  还没有收藏过帖子。看到喜欢的返图或教程，点击「收藏」就会出现在这里。
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {bookmarks.map(({ id: bookmarkId, post }) => {
                    const catMeta = isValidCategory(post.category)
                      ? CATEGORY_MAP[post.category]
                      : null;
                    return (
                      <li key={bookmarkId} className="py-3.5 first:pt-0 last:pb-0">
                        <Link
                          href={`/posts/${post.id}`}
                          className="group flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {catMeta && (
                                <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                                  {catMeta.label}
                                </span>
                              )}
                              <span className="text-[11px] text-[#71717A]">
                                作者：{post.author.username}
                              </span>
                            </div>
                            <h3 className="mt-1.5 truncate text-sm font-semibold text-[#18181B] group-hover:text-[#3B5BDB]">
                              {post.title}
                            </h3>
                            <p className="mt-1 text-[11px] text-[#71717A]">
                              {post._count.images} 张图片
                            </p>
                          </div>
                          {post.images[0]?.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.images[0].url}
                              alt={post.title}
                              className="h-14 w-20 shrink-0 rounded-lg border border-[#E5E9F0] object-cover"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ))}

            {activeTab === "drafts" &&
              isSelf &&
              (drafts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#71717A]">
                  草稿箱是空的。发帖时点击「存为草稿」，内容会保存在这里。
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {drafts.map((draft) => {
                    const catMeta = isValidCategory(draft.category)
                      ? CATEGORY_MAP[draft.category]
                      : null;
                    return (
                      <li
                        key={draft.id}
                        className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                              草稿
                            </span>
                            {catMeta && (
                              <span className="rounded bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-medium text-[#3B5BDB]">
                                {catMeta.label}
                              </span>
                            )}
                            <span className="text-[11px] text-[#71717A]">
                              更新于 {formatDate(draft.updatedAt)}
                            </span>
                          </div>
                          <h3 className="mt-1 truncate text-sm font-semibold text-[#18181B]">
                            {draft.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/posts/${draft.id}/edit`}
                            className="shrink-0 rounded-lg border border-[#E5E9F0] bg-white px-3 py-1.5 text-xs font-medium text-[#3B5BDB] hover:bg-[#EEF2FF]"
                          >
                            继续编辑
                          </Link>
                          <DraftDeleteButton draftId={draft.id} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
