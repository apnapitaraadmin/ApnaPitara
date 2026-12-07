import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/admin";

export default async function AdminPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/admin/login");
  }

  redirect(user.app_metadata.role === "admin" ? "/admin/sellers" : "/");
}
