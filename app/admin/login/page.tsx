import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/admin";
import LoginForm from "./login-form";

export default async function AdminLoginPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect(user.app_metadata.role === "admin" ? "/admin/sellers" : "/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffdf9] px-4 py-12 text-[#30251f]">
      <section className="w-full max-w-md border border-[#eee3da] bg-white p-6 shadow-sm sm:p-9">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">
          APNA PITARA · ADMIN
        </p>
        <h1 className="mt-3 font-serif text-3xl text-[#6e263c]">
          Admin sign in
        </h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Sign in with an authorized administrator account.
        </p>
        <LoginForm />
      </section>
    </main>
  );
}
