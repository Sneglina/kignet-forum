import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BookmarkButton } from "@/components/BookmarkButton";
import { PostActions } from "@/components/PostActions";
import { PostImageGallery } from "@/components/PostImageGallery";
import { ReplySection } from "@/components/ReplySection";
import { UserAvatar } from "@/components/UserAvatar";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { collectPostDetailPluginData } from "@/plugins/registry";
import { CATEGORY_MAP, isValidCategory } from "@/types/forum";

interface PostDetailPageProps {
  params: Promise<{ id: string }>;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function PostDetailPage({ params }: PostDetailPageProps) {
  const user = await getCurrentUser();
  const { id } = await params;

  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      author: {
        select: { id: true, username: true, role: true, avatarUrl: true },
      },
      images: {
        orderBy: { order: "asc" },
        select: { id: true, url: true, order: true },
      },
      replies: {
        where: { parentId: null },
        orderBy: { floorNumber: "asc" },
        include: {
          author: {
            select: { id: true, username: true, role: true, avatarUrl: true },
          },
          children: {
            orderBy: { createdAt: "asc" },
            include: {
              author: {
                select: { id: true, username: true, role: true, avatarUrl: true },
              },
              replyToUser: {
                select: { id: true, username: true },
              },
            },
          },
        },
      },
      _count: {
        select: { bookmarks: true, replies: true },
      },
    },
  });

  if (!post) {
    notFound();
  }

  const canManage =
    user !== null && (user.id === post.authorId || user.role === "ADMIN");

  if (post.status === "DRAFT" && !canManage) {
    redirect("/");
  }

  const userBookmark =
    user && post.status === "PUBLISHED"
      ? await prisma.bookmark.findUnique({
          where: {
            userId_postId: { userId: user.id, postId: post.id },
          },
          select: { id: true },
        })
      : null;

  const categoryMeta = isValidCategory(post.category)
    ? CATEGORY_MAP[post.category]
    : null;
  const totalReplyCount = post._count.replies;

  const pluginData = await collectPostDetailPluginData({
    id: post.id,
    title: post.title,
    content: post.content,
    category: post.category,
    imageCount: post.images.length,
    authorName: post.author.username,
  });

  return (
    <AppShell
      user={user}
      activePath={`/posts/${post.id}`}
      activeCategory={post.category}
    >
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex items-center gap-2 text-xs text-[#71717A]">
          <Link href="/" className="hover:text-[#18181B]">
            首页
          </Link>
          <span>/</span>
          {categoryMeta && (
            <>
              <Link
                href={`/?category=${categoryMeta.id}`}
                className="hover:text-[#18181B]"
              >
                {categoryMeta.label}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="truncate text-[#52525B]">
            {post.status === "DRAFT" ? "草稿预览" : "帖子详情"}
          </span>
        </div>

        {post.status === "DRAFT" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            这是一篇草稿，目前仅你自己可见。点击右上角「编辑」可继续修改并正式发布。
          </div>
        )}

        <article className="rounded-xl border border-[#E5E9F0] bg-white p-6">
          <header className="border-b border-[#E5E9F0] pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {categoryMeta && (
                    <span className="inline-block rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-medium text-[#3B5BDB]">
                      {categoryMeta.label}
                    </span>
                  )}
                  {post.status === "DRAFT" && (
                    <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      草稿
                    </span>
                  )}
                </div>
                <h1 className="mt-2 text-xl font-semibold leading-snug text-[#18181B]">
                  {post.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {post.status === "PUBLISHED" && (
                  <BookmarkButton
                    postId={post.id}
                    initialBookmarked={Boolean(userBookmark)}
                    initialCount={post._count.bookmarks}
                    isLoggedIn={user !== null}
                  />
                )}
                {canManage && <PostActions postId={post.id} />}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#71717A]">
              <Link
                href={`/users/${post.author.id}`}
                className="flex items-center gap-1.5 font-medium text-[#18181B] hover:text-[#3B5BDB]"
              >
                <UserAvatar
                  username={post.author.username}
                  avatarUrl={post.author.avatarUrl}
                  size="xs"
                />
                {post.author.username}
              </Link>
              <span>发布于 {formatDate(post.createdAt)}</span>
              <span>{post.images.length} 张图片</span>
              <span>{totalReplyCount} 条回复</span>
              {pluginData.badges.map((badge, idx) => (
                <span
                  key={`${badge.pluginId}-${idx}`}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    badge.tone === "indigo"
                      ? "bg-[#EEF2FF] text-[#3B5BDB]"
                      : "border border-[#E5E9F0] bg-[#F5F7FA] text-[#52525B]"
                  }`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          </header>

          {/* 图集区 */}
          {post.images.length > 0 && (
            <div className="mt-5 space-y-3">
              <PostImageGallery images={post.images} title={post.title} />
              {pluginData.banners.map((banner) => (
                <div
                  key={banner.pluginId}
                  className="rounded-lg border border-[#E5E9F0] bg-[#F8FAFC] px-4 py-2.5 text-xs"
                >
                  <p className="font-medium text-[#334155]">{banner.title}</p>
                  <p className="mt-0.5 leading-relaxed text-[#64748B]">
                    {banner.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* 正文区 */}
          {post.content && (
            <div className="mt-5 whitespace-pre-wrap text-[15px] leading-7 text-[#27272A]">
              {post.content}
            </div>
          )}
        </article>

        {/* 盖楼回复区（仅已发布帖子开放） */}
        {post.status === "PUBLISHED" && (
          <ReplySection
            postId={post.id}
            initialReplies={post.replies.map((reply) => ({
              id: reply.id,
              content: reply.content,
              floorNumber: reply.floorNumber,
              createdAt: reply.createdAt.toISOString(),
              editedAt: reply.editedAt ? reply.editedAt.toISOString() : null,
              author: reply.author,
              children: reply.children.map((child) => ({
                id: child.id,
                content: child.content,
                createdAt: child.createdAt.toISOString(),
                editedAt: child.editedAt ? child.editedAt.toISOString() : null,
                author: child.author,
                replyToUser: child.replyToUser,
              })),
            }))}
            currentUserId={user?.id ?? null}
            currentUserRole={user?.role ?? null}
          />
        )}
      </div>
    </AppShell>
  );
}
