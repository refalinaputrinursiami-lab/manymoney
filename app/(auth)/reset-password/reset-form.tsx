"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { IconAlert, IconCheck, IconEye, IconEyeOff } from "@/components/icons";

export function ResetPasswordForm() {
  const router = useRouter();
  const supabase = createClient();

  const [memeriksa, setMemeriksa] = useState(true);
  const [sesiAda, setSesiAda] = useState(false);
  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sukses, setSukses] = useState(false);

  useEffect(() => {
    let aktif = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!aktif) return;
      setSesiAda(Boolean(data.session));
      setMemeriksa(false);
    });

    const { data: langganan } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!aktif) return;
      if (session) {
        setSesiAda(true);
        setMemeriksa(false);
      }
    });

    return () => {
      aktif = false;
      langganan.subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleSimpan(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (password !== konfirmasi) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (err) {
      const p = err.message.toLowerCase();
      if (p.includes("should be different")) {
        setError("Password baru harus berbeda dari password sebelumnya.");
      } else if (p.includes("weak")) {
        setError("Password terlalu lemah. Gunakan kombinasi huruf dan angka.");
      } else if (p.includes("session") || p.includes("unauthorized")) {
        setError("Sesi reset sudah berakhir. Silakan minta link reset yang baru.");
        setSesiAda(false);
      } else {
        setError("Gagal mengubah password. Coba lagi sebentar lagi.");
      }
      return;
    }

    setSukses(true);
    setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 900);
  }

  if (memeriksa) {
    return (
      <div className="flex flex-col items-center py-10">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-teal-200 border-t-teal-600" />
        <p className="mt-4 text-sm text-slate-500">Memeriksa link reset...</p>
      </div>
    );
  }

  if (sukses) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
          <IconCheck className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">Password Diperbarui</h1>
        <p className="mt-2 text-sm text-slate-500">
          Password berhasil diubah. Sebentar lagi kamu diarahkan ke dashboard...
        </p>
        <Link href="/dashboard" className="btn btn-primary mt-6 w-full py-3">Ke Dashboard</Link>
      </div>
    );
  }

  if (!sesiAda) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <IconAlert className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">Link Tidak Valid</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Sesi reset password tidak ditemukan atau sudah kedaluwarsa. Minta link baru lewat halaman
          lupa password.
        </p>
        <div className="mt-6 space-y-3">
          <Link href="/lupa-password" className="btn btn-primary w-full py-3">Minta Link Reset Baru</Link>
          <Link href="/login" className="btn btn-outline w-full py-3">Kembali ke Halaman Masuk</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Buat Password Baru</h1>
        <p className="mt-1.5 text-sm text-slate-500">Masukkan password baru untuk akunmu</p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSimpan} className="space-y-4" noValidate>
        <div>
          <label htmlFor="password" className="label">Password Baru</label>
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
          <label htmlFor="konfirmasi" className="label">Ulangi Password Baru</label>
          <input
            id="konfirmasi"
            type={lihat ? "text" : "password"}
            autoComplete="new-password"
            className="input"
            placeholder="Ketik ulang password baru"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary w-full py-3">
          {loading ? "Menyimpan..." : "Simpan Password Baru"}
        </button>
      </form>
    </div>
  );
}
