import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PostForm } from "@/components/PostForm";
import { getCurrentUser } from "@/lib/auth";
import { isValidCategory, type PostCategory } from "@/types/forum";

export const dynamic = "force-dynamic";

interface NewPostPageProps {
  searchParams: Promise<{ category?: string }>;
}

export default async function NewPostPage({ searchParams }: NewPostPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const defaultCategory: PostCategory =
    params.category && isValidCategory(params.category)
      ? params.category
      : "photos";

  return (
    <AppShell user={user} activePath="/posts/new" activeCategory={defaultCategory}>
      <PostForm
        key={`new-${defaultCategory}`}
        mode="create"
        defaultCategory={defaultCategory}
      />
    </AppShell>
  );
}
