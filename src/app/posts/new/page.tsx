import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PostForm } from "@/components/PostForm";
import { getCurrentUser } from "@/lib/auth";

export default async function NewPostPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell user={user} activePath="/posts/new">
      <PostForm mode="create" />
    </AppShell>
  );
}
