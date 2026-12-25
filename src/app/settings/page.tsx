import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/SettingsClient";
import { getCurrentUser } from "@/lib/auth";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell user={user} activePath="/settings">
      <SettingsClient
        initialUser={{
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          bio: user.bio,
          avatarUrl: user.avatarUrl,
          coverTheme: user.coverTheme,
          coverImageUrl: user.coverImageUrl,
          identityTag: user.identityTag,
          characterTags: user.characterTags,
          city: user.city,
          hideReplies: user.hideReplies,
          hideGallery: user.hideGallery,
          allowMessages: user.allowMessages,
        }}
      />
    </AppShell>
  );
}
