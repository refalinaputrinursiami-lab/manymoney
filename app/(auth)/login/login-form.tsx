"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { IconAlert, IconCheck, IconEye, IconEyeOff } from "@/components/icons";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihat, setLihat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(searchParams.get("error") || "");
  const [pesan] = useState(searchParams.get("pesan") || "");
  const [belumKonfirmasi, setBelumKonfirmasi] = useState(false);
  const [mengirimUlang, setMengirimUlang] = useState(false);
  const [infoKirimUlang, setInfoKirimUlang] = useState("");

  const redirectParam = searchParams.get("redirect");
  const redirectTujuan =
    redirectParam && redirectParam.startsWith("/") && !redirectParam.startsWith("//")
      ? redirectParam
      : "/dashboard";

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfoKirimUlang("");
    setBelumKonfirmasi(false);

    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (err) {
      const pesanError = err.message.toLowerCase();
      if (pesanError.includes("invalid login credentials")) {
        setError("Email atau password salah.");
      } else if (pesanError.includes("email not confirmed")) {
        setError("Email kamu belum dikonfirmasi. Cek kotak masuk, atau kirim ulang email verifikasinya.");
        setBelumKonfirmasi(true);
      } else if (pesanError.includes("too many") || pesanError.includes("rate limit")) {
        setError("Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.");
      } else {
        setError(err.message);
      }
      return;
    }

    router.replace(redirectTujuan);
    router.refresh();
  }

  async function kirimUlangVerifikasi() {
    if (!email.trim()) {
      setError("Isi email kamu dulu ya, lalu tekan kirim ulang.");
      return;
    }
    setMengirimUlang(true);
    setError("");
    const { error: err } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
    setMengirimUlang(false);
    if (err) {
      setError(
        err.message.toLowerCase().includes("too many")
          ? "Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi."
          : "Gagal mengirim ulang email verifikasi. Coba lagi sebentar lagi."
      );
      return;
    }
    setBelumKonfirmasi(false);
    setInfoKirimUlang(`Email verifikasi sudah dikirim ulang ke ${email.trim()}. Cek inbox atau folder Spam.`);
  }

  return (
    <div>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Selamat Datang Kembali</h1>
        <p className="mt-1.5 text-sm text-slate-500">Masuk untuk lanjut mengatur keuanganmu</p>
      </div>

      {pesan && !error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800">
          <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{pesan}</span>
        </div>
      )}

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p>{error}</p>
            {belumKonfirmasi && (
              <button
                type="button"
                onClick={kirimUlangVerifikasi}
                disabled={mengirimUlang}
                className="mt-2 font-semibold text-rose-800 underline underline-offset-2 disabled:opacity-60"
              >
                {mengirimUlang ? "Mengirim..." : "Kirim ulang email verifikasi"}
              </button>
            )}
          </div>
        </div>
      )}

      {infoKirimUlang && (
        <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800">
          {infoKirimUlang}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="label mb-0">Password</label>
            <Link href="/lupa-password" className="text-xs font-semibold text-teal-700 hover:underline">
              Lupa password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={lihat ? "text" : "password"}
              autoComplete="current-password"
              className="input pr-11"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setLihat((v) => !v)}
              aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {lihat ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary mt-2 w-full py-3">
          {loading ? "Memproses..." : "Masuk"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Belum punya akun?{" "}
        <Link href="/register" className="tautan">Daftar gratis</Link>
      </p>
    </div>
  );
}
