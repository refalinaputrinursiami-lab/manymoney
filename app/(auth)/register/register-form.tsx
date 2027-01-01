"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { IconAlert, IconCheck, IconEye, IconEyeOff } from "@/components/icons";

export function RegisterForm() {
  const router = useRouter();
  const supabase = createClient();

  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // State setelah pendaftaran berhasil tapi perlu verifikasi email
  const [menungguVerifikasi, setMenungguVerifikasi] = useState(false);
  const [mengirimUlang, setMengirimUlang] = useState(false);
  const [info, setInfo] = useState("");

  async function handleDaftar(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const namaBersih = nama.trim();
    const emailBersih = email.trim();

    if (!namaBersih) {
      setError("Nama wajib diisi.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailBersih)) {
      setError("Format email tidak valid.");
      return;
    }
    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (password !== konfirmasi) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: emailBersih,
      password,
      options: {
        data: { nama: namaBersih },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
    setLoading(false);

    if (err) {
      const p = err.message.toLowerCase();
      if (p.includes("already registered") || p.includes("already exists")) {
        setError("Email ini sudah terdaftar. Silakan masuk.");
      } else if (p.includes("password")) {
        setError("Password terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.");
      } else if (p.includes("too many") || p.includes("rate limit")) {
        setError("Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.");
      } else {
        setError(err.message);
      }
      return;
    }

    if (data.session) {
      router.replace("/dashboard");
      router.refresh();
      return;
    }

    // Supabase menyamarkan email yang sudah terdaftar: user dikembalikan
    // tanpa identities dan tanpa mengirim email apa pun.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError("Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.");
      return;
    }

    setMenungguVerifikasi(true);
  }

  async function kirimUlang() {
    setMengirimUlang(true);
    setError("");
    setInfo("");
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
    setInfo(`Email verifikasi sudah dikirim ulang ke ${email.trim()}.`);
  }

  if (menungguVerifikasi) {
    return (
      <div>
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
            <IconCheck className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">Cek Email Kamu 📬</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Kami sudah mengirim link verifikasi ke{" "}
            <span className="font-semibold text-slate-700">{email.trim()}</span>. Buka link tersebut
            untuk mengaktifkan akun, lalu kamu akan diarahkan ke dashboard.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800">
            {info}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={kirimUlang}
            disabled={mengirimUlang}
            className="btn btn-outline w-full py-3"
          >
            {mengirimUlang ? "Mengirim..." : "Kirim ulang email verifikasi"}
          </button>
          <Link href="/login" className="btn btn-primary w-full py-3">
            Ke Halaman Masuk
          </Link>
        </div>

        <p className="mt-5 text-center text-xs leading-relaxed text-slate-400">
          Email belum masuk? Cek folder Spam/Promosi, atau tunggu beberapa menit lalu kirim ulang.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Buat Akun Gratis</h1>
        <p className="mt-1.5 text-sm text-slate-500">Mulai atur keuanganmu dalam hitungan menit</p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleDaftar} className="space-y-4" noValidate>
        <div>
          <label htmlFor="nama" className="label">Nama</label>
          <input
            id="nama"
            type="text"
            autoComplete="name"
            className="input"
            placeholder="Nama kamu"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            maxLength={80}
            required
          />
        </div>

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
          <label htmlFor="password" className="label">Password</label>
          <div className="relative">
            <input
              id="password"
              type={lihat ? "text" : "password"}
              autoComplete="new-password"
              className="input pr-11"
              placeholder="Minimal 8 karakter"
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

        <div>
          <label htmlFor="konfirmasi" className="label">Ulangi Password</label>
          <input
            id="konfirmasi"
            type={lihat ? "text" : "password"}
            autoComplete="new-password"
            className="input"
            placeholder="Ketik ulang password"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary mt-2 w-full py-3">
          {loading ? "Membuat akun..." : "Daftar Sekarang"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Sudah punya akun?{" "}
        <Link href="/login" className="tautan">Masuk</Link>
      </p>
    </div>
  );
}
