import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-teal-200/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-emerald-200/50 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="kartu animasi-muncul p-6 shadow-xl shadow-teal-900/5 sm:p-8">{children}</div>
        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
          Dengan melanjutkan, kamu setuju menjaga kerahasiaan akun dan passwordmu sendiri.
        </p>
      </div>
    </div>
  );
}
