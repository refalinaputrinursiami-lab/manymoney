import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/supabase/server";
import { pastikanProfil } from "@/lib/supabase/ensure";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { IconSettings } from "@/components/icons";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) redirect("/login");

  const profil = await pastikanProfil(user);
  const inisial = (profil.nama || user.email || "U").trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen">
      <Sidebar nama={profil.nama} email={user.email} />

      {/* Topbar khusus mobile */}
      <header className="tanpa-cetak sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl lg:hidden">
        <Logo href="/dashboard" />
        <Link
          href="/pengaturan"
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
            {inisial}
          </span>
          <IconSettings className="h-4 w-4 text-slate-400" />
        </Link>
      </header>

      <main className="saat-cetak lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
