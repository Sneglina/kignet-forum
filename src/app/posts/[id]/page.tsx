import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PostActions } from "@/components/PostActions";
import { PostImageGallery } from "@/components/PostImageGallery";
import { ReplySection } from "@/components/ReplySection";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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
        select: { id: true, username: true, role: true },
      },
      images: {
        orderBy: { order: "asc" },
        select: { id: true, url: true, order: true },
      },
      replies: {
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, username: true, role: true },
          },
        },
      },
      _count: {
        select: { replies: true },
      },
    },
  });

  if (!post) {
    notFound();
  }

  const categoryMeta = isValidCategory(post.category)
    ? CATEGORY_MAP[post.category]
    : null;
  const canManage =
    user !== null && (user.id === post.authorId || user.role === "ADMIN");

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
          <span className="truncate text-[#52525B]">帖子详情</span>
        </div>

        <article className="rounded-xl border border-[#E5E9F0] bg-white p-6">
          <header className="border-b border-[#E5E9F0] pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {categoryMeta && (
                  <span className="inline-block rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-medium text-[#3B5BDB]">
                    {categoryMeta.label}
                  </span>
                )}
                <h1 className="mt-2 text-xl font-semibold leading-snug text-[#18181B]">
                  {post.title}
                </h1>
              </div>
              {canManage && <PostActions postId={post.id} />}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#71717A]">
              <span className="flex items-center gap-1.5 font-medium text-[#18181B]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#3B5BDB]/10 text-[11px] font-semibold text-[#3B5BDB]">
                  {post.author.username.slice(0, 1).toUpperCase()}
                </span>
                {post.author.username}
              </span>
              <span>发布于 {formatDate(post.createdAt)}</span>
              <span>{post.images.length} 张图片</span>
              <span>{post._count.replies} 条回复</span>
            </div>
          </header>

          {/* 图集区 */}
          {post.images.length > 0 && (
            <div className="mt-5">
              <PostImageGallery images={post.images} title={post.title} />
            </div>
          )}

          {/* 正文区 */}
          {post.content && (
            <div className="mt-5 whitespace-pre-wrap text-[15px] leading-7 text-[#27272A]">
              {post.content}
            </div>
          )}
        </article>

        {/* 盖楼回复区 */}
        <ReplySection
          postId={post.id}
          initialReplies={post.replies.map((reply) => ({
            id: reply.id,
            content: reply.content,
            createdAt: reply.createdAt.toISOString(),
            author: reply.author,
          }))}
          currentUserId={user?.id ?? null}
          currentUserRole={user?.role ?? null}
        />
      </div>
    </AppShell>
  );
}
