"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { IconAlert, IconCheck } from "@/components/icons";

export function LupaPasswordForm() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [terkirim, setTerkirim] = useState(false);

  async function handleKirim(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Format email tidak valid.");
      return;
    }

    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);

    if (err) {
      const p = err.message.toLowerCase();
      if (p.includes("too many") || p.includes("rate limit")) {
        setError("Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.");
      } else {
        setError("Gagal mengirim link reset. Coba lagi sebentar lagi.");
      }
      return;
    }
    setTerkirim(true);
  }

  if (terkirim) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
          <IconCheck className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">Cek Email Kamu</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Kalau <span className="font-semibold text-slate-700">{email.trim()}</span> terdaftar, kami
          sudah mengirim link untuk mengatur ulang password. Buka link tersebut, lalu buat password baru.
        </p>
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => setTerkirim(false)}
            className="btn btn-outline w-full py-3"
          >
            Kirim ke email lain
          </button>
          <Link href="/login" className="btn btn-primary w-full py-3">Kembali ke Halaman Masuk</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Lupa Password?</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Masukkan email akunmu, kami kirimkan link untuk membuat password baru.
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleKirim} className="space-y-4" noValidate>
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
        <button type="submit" disabled={loading} className="btn btn-primary w-full py-3">
          {loading ? "Mengirim..." : "Kirim Link Reset Password"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Ingat passwordmu?{" "}
        <Link href="/login" className="tautan">Masuk</Link>
      </p>
    </div>
  );
}
