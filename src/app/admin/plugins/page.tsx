import { AdminForbidden, AdminNav } from "@/components/AdminNav";
import { AdminPluginsClient } from "@/components/AdminPluginsClient";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { getAllPluginsWithState } from "@/plugins/registry";

export default async function AdminPluginsPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <AppShell user={user} activePath="/admin/plugins">
        <AdminForbidden isLoggedIn={user !== null} />
      </AppShell>
    );
  }

  const plugins = await getAllPluginsWithState();

  return (
    <AppShell user={user} activePath="/admin/plugins">
      <div className="mx-auto max-w-5xl space-y-5">
        <AdminNav activePath="/admin/plugins" />
        <AdminPluginsClient initialPlugins={plugins} />
      </div>
    </AppShell>
  );
}
