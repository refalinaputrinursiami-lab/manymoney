import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun Manymoney untuk mengelola anggaran dan keuanganmu.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-slate-100" />}>
      <LoginForm />
    </Suspense>
  );
}
