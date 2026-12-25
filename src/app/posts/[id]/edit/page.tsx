import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PostForm } from "@/components/PostForm";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  isValidCategory,
  type PostCategory,
  type PostStatus,
} from "@/types/forum";

interface EditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditPostPage({ params }: EditPostPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      images: {
        orderBy: { order: "asc" },
        select: { url: true },
      },
    },
  });

  if (!post) {
    notFound();
  }
  if (post.authorId !== user.id && user.role !== "ADMIN") {
    redirect(`/posts/${id}`);
  }

  const category: PostCategory = isValidCategory(post.category)
    ? post.category
    : "photos";
  const status: PostStatus = post.status === "DRAFT" ? "DRAFT" : "PUBLISHED";

  return (
    <AppShell
      user={user}
      activePath={`/posts/${id}/edit`}
      activeCategory={category}
    >
      <PostForm
        key={`edit-${post.id}-${post.updatedAt.getTime()}`}
        mode="edit"
        postId={post.id}
        initialData={{
          title: post.title,
          content: post.content,
          category,
          status,
          imageUrls: post.images.map((img) => img.url),
        }}
      />
    </AppShell>
  );
}
